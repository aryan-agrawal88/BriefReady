import type {
  Evidence,
  EvidenceSourceType,
  Requirement,
  VerificationCheck,
  VerificationResult,
} from "../../../shared/contracts";
import type { RequirementCandidate, VerifiedCandidate } from "./types";

const denialBeforeTerm =
  /\b(?:no|not|never|don't need|do not need|doesn't need|does not need|don't want|do not want|don't like|do not like|doesn't like|does not like|shouldn't|should not|not required|not needed|not necessary|do not require|does not require|don't require|without)\s+(?:[\w-]+\s+){0,2}$/i;
const denialAfterTerm =
  /^\s+(?:(?:is\s+)?(?:not required|not needed|unnecessary)|isn't required|isn't needed)\b/i;
const absenceBeforeTerm =
  /\b(?:don't have|do not have|doesn't have|does not have|haven't got|hasn't got)\s+(?:[\w-]+\s+){0,2}$/i;
const uncertaintyPattern =
  /\b(?:maybe|perhaps|possibly|might|could|not sure|uncertain|later|yet|if possible|eventually|asap|soon|tbd|to be decided|around)\b/i;
const requirementIntentPattern =
  /\b(?:need|want|require(?:d)?|must|should|include|add|build|create|provide|supply|support|allow|enable|implement|prefer|like|budget|deadline|due\s+date|by|before|within|works?\s+on\s+mobile|acceptance\s+criteria)\b/i;
const numberPattern = /\d+(?:[,.]\d+)*%?/g;

function check(passed: boolean, explanation: string): VerificationCheck {
  return { passed, explanation };
}

function findClause(
  sourceText: string,
  range: RequirementCandidate["range"],
): string {
  if (!range) return "";
  const separators = /[;,\n.!?]|\b(?:but|however|although|except)\b/gi;
  let start = 0;
  let end = sourceText.length;
  let match: RegExpExecArray | null;
  while ((match = separators.exec(sourceText)) !== null) {
    const boundaryStart = match.index;
    const boundaryEnd = boundaryStart + match[0].length;
    if (boundaryEnd <= range.start) {
      start = boundaryEnd;
    } else if (boundaryStart >= range.end) {
      end = boundaryStart;
      break;
    }
  }
  return sourceText.slice(start, end);
}

function findIntentContext(
  sourceText: string,
  range: RequirementCandidate["range"],
): string {
  if (!range) return "";
  const separators = /[;.!?\n]|\b(?:but|however|although|except)\b/gi;
  let start = 0;
  let end = sourceText.length;
  let match: RegExpExecArray | null;
  while ((match = separators.exec(sourceText)) !== null) {
    const boundaryStart = match.index;
    const boundaryEnd = boundaryStart + match[0].length;
    if (boundaryEnd <= range.start) {
      start = boundaryEnd;
    } else if (boundaryStart >= range.end) {
      end = boundaryStart;
      break;
    }
  }
  return sourceText.slice(start, end);
}

function hasNumbers(text: string): string[] {
  return text.match(numberPattern) ?? [];
}

function findWholeAnchorIndex(quotation: string, anchor: string): number {
  if (!anchor.trim()) return -1;
  const normalizedAnchor = anchor.trim().toLowerCase();
  const normalizedQuotation = quotation.toLowerCase();
  let index = normalizedQuotation.indexOf(normalizedAnchor);
  while (index >= 0) {
    const before = quotation[index - 1] ?? "";
    const after = quotation[index + anchor.trim().length] ?? "";
    const isWordCharacter = (character: string) =>
      /[\p{L}\p{N}_]/u.test(character);
    if (!isWordCharacter(before) && !isWordCharacter(after)) return index;
    index = normalizedQuotation.indexOf(normalizedAnchor, index + 1);
  }
  return -1;
}

export function verifyCandidate(
  sourceText: string,
  candidate: RequirementCandidate,
  sourceId = "client-message",
  sourceLabel = "Original client message",
  sourceType: EvidenceSourceType = "client_message",
): VerifiedCandidate {
  const range = candidate.range;
  const start = range?.start ?? -1;
  const end = range?.end ?? -1;
  const rangeIsValid =
    range !== undefined &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end > start &&
    end <= sourceText.length;
  const extractedQuotation = rangeIsValid
    ? sourceText.slice(start, end)
    : "";
  const anchorInQuotation = rangeIsValid
    ? findWholeAnchorIndex(extractedQuotation, candidate.anchor)
    : -1;
  const quotationIsVerified =
    rangeIsValid &&
    extractedQuotation === candidate.quotation &&
    anchorInQuotation >= 0;
  const sourceQuotation = check(
    quotationIsVerified,
    quotationIsVerified
      ? "The quotation and source range match the original text and contain the claim anchor."
      : "The quotation, source range, or whole-word claim anchor does not match the original text.",
  );

  const clause = findClause(sourceText, candidate.range);
  const intentContext = findIntentContext(sourceText, candidate.range);
  const hasRequirementIntent = requirementIntentPattern.test(intentContext);

  const claimNumbers = hasNumbers(candidate.statement);
  const quoteNumbers = hasNumbers(candidate.quotation);
  let nextQuoteNumber = 0;
  const numbersMatch = claimNumbers.every((number) => {
    const index = quoteNumbers.indexOf(number, nextQuoteNumber);
    if (index < 0) return false;
    nextQuoteNumber = index + 1;
    return true;
  });
  const numericalConsistency = check(
    numbersMatch,
    numbersMatch
      ? "Every number in the requirement appears in its supporting quotation."
      : "A number in the requirement is absent from its supporting quotation.",
  );

  const anchorStart =
    quotationIsVerified && range
      ? start + anchorInQuotation
      : -1;
  const anchorEnd =
    anchorStart >= 0 ? anchorStart + candidate.anchor.trim().length : -1;
  const before =
    anchorStart >= 0
      ? sourceText.slice(Math.max(0, anchorStart - 60), anchorStart)
      : "";
  const after =
    anchorEnd >= 0
      ? sourceText.slice(anchorEnd, Math.min(sourceText.length, anchorEnd + 40))
      : "";
  const denied =
    anchorStart >= 0 &&
    (denialBeforeTerm.test(before) || denialAfterTerm.test(after));
  const absenceStated =
    anchorStart >= 0 && absenceBeforeTerm.test(before);
  const negation = check(
    anchorStart >= 0 && !denied && !absenceStated,
    anchorStart < 0
      ? "Negation cannot be assessed without a verified source quotation."
      : denied
        ? "The nearby source text explicitly denies this requirement."
        : absenceStated
          ? "The source describes something as not yet present; it does not confirm the requirement."
          : "No directly attached negation was found for this claim.",
  );

  const uncertain = uncertaintyPattern.test(clause);
  const uncertainty = check(
    !uncertain,
    uncertain
      ? "The source uses tentative, incomplete, or time-uncertain language."
      : "No uncertainty marker was found in the supporting clause.",
  );

  let decision: VerificationResult["decision"] = "accepted";
  if (!sourceQuotation.passed || !numericalConsistency.passed || denied) {
    decision = "rejected";
  } else if (!hasRequirementIntent || !negation.passed || !uncertainty.passed) {
    decision = "unclear";
  }

  const evidence: Evidence[] = quotationIsVerified
    ? [
        {
          id: `${candidate.id}-evidence`,
          sourceType,
          sourceId,
          sourceLabel,
          quotation: candidate.quotation,
          ...(range ? { range } : {}),
          recordedAt: new Date().toISOString(),
        },
      ]
    : [];
  const checks = {
    sourceQuotation,
    numericalConsistency,
    negation,
    uncertainty,
  };
  const explanation =
    decision === "accepted"
      ? "Accepted: the source citation is exact and no numerical mismatch, negation, or uncertainty was found."
      : decision === "rejected"
        ? [
            !sourceQuotation.passed ? sourceQuotation.explanation : "",
            !numericalConsistency.passed
              ? numericalConsistency.explanation
              : "",
            denied ? negation.explanation : "",
          ]
            .filter(Boolean)
            .join(" ")
        : [
            !hasRequirementIntent
              ? "The source mentions this subject without clearly requesting or specifying it."
              : "",
            !negation.passed ? negation.explanation : "",
            !uncertainty.passed ? uncertainty.explanation : "",
          ]
            .filter(Boolean)
            .join(" ");

  const common = {
    id: candidate.id,
    category: candidate.category,
    statement: candidate.statement,
    explanation,
    weight: candidate.weight,
  };
  const requirement: Requirement =
    decision === "accepted"
      ? {
          ...common,
          status: "confirmed",
          evidence: [evidence[0]],
        }
      : {
          ...common,
          status: "unclear",
          evidence,
        };
  const verification: VerificationResult = {
    requirementId: candidate.id,
    decision,
    checks,
    evidence,
    explanation,
    verifiedAt: new Date().toISOString(),
  };

  return { requirement, verification };
}
