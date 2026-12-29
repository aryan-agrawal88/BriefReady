import type {
  MissingRequirement,
  Requirement,
  RequirementCategory,
  EvidenceSourceType,
  ClarificationQuestion,
  RequirementSuggestion,
  VerificationResult,
} from "../../../shared/contracts";
import { verifyCandidate } from "./citationLock";
import { DEFAULT_RULES, SUPPORTED_CATEGORIES } from "./rules";
import type { AnalyzerRule, BriefAnalysis, RequirementCandidate } from "./types";

function createCandidate(
  sourceText: string,
  rule: AnalyzerRule,
  match: RegExpExecArray,
): RequirementCandidate {
  const start = match.index;
  const end = start + match[0].length;
  const statement = rule.describe(match).trim();
  return {
    id: `req-${start}-${rule.id}`,
    ruleId: rule.id,
    category: rule.category,
    statement,
    anchor: match[0],
    quotation: sourceText.slice(start, end),
    range: { start, end },
    weight: rule.weight,
  };
}

function addConflictGroups(
  requirements: Requirement[],
  verifications: VerificationResult[],
  candidateRuleIds: Map<string, string>,
): { requirements: Requirement[]; verifications: VerificationResult[] } {
  const requirementById = new Map(
    requirements.map((requirement) => [requirement.id, requirement]),
  );
  const verificationById = new Map(
    verifications.map((verification) => [
      verification.requirementId,
      verification,
    ]),
  );
  const grouped = new Map<string, string[]>();

  for (const [requirementId, ruleId] of candidateRuleIds) {
    const verification = verificationById.get(requirementId);
    if (verification?.decision !== "accepted" && verification?.decision !== "rejected") {
      continue;
    }
    const group = grouped.get(ruleId) ?? [];
    group.push(requirementId);
    grouped.set(ruleId, group);
  }

  for (const [ruleId, ids] of grouped) {
    const decisions = ids.map(
      (id) => verificationById.get(id)?.decision,
    );
    if (!decisions.includes("accepted") || !decisions.includes("rejected")) {
      continue;
    }
    const conflictGroupId = `conflict-${ruleId}`;
    for (const id of ids) {
      const requirement = requirementById.get(id);
      const verification = verificationById.get(id);
      if (!requirement || !verification) continue;

      requirementById.set(id, {
        ...requirement,
        status: "unclear",
        conflictGroupId,
        explanation:
          "Conflicting statements about this requirement appear in the source message.",
      });
      verificationById.set(id, {
        ...verification,
        decision: "unclear",
        explanation:
          "Conflicting statements about this requirement appear in the source message.",
      });
    }
  }

  return {
    requirements: requirements.map(
      (requirement) => requirementById.get(requirement.id) ?? requirement,
    ),
    verifications: verifications.map(
      (verification) =>
        verificationById.get(verification.requirementId) ?? verification,
    ),
  };
}

function missingRequirement(
  category: RequirementCategory,
): MissingRequirement {
  const label = category.replaceAll("_", " ");
  return {
    id: `missing-${category}`,
    category,
    statement: `No ${label} requirement found`,
    explanation: `No explicit evidence for ${label} appears in this message.`,
    status: "missing",
    evidence: [],
    weight: 1,
  };
}

function finalizeCandidates(
  sourceText: string,
  candidates: RequirementCandidate[],
  categories: readonly RequirementCategory[],
  sourceId = "client-message",
  sourceLabel = "Original client message",
  sourceType: EvidenceSourceType = "client_message",
): BriefAnalysis {
  const requirements: Requirement[] = [];
  const verifications: VerificationResult[] = [];
  const candidateRuleIds = new Map<string, string>();
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const uniqueKey = candidate.range
      ? `${candidate.category}:${candidate.range.start}:${candidate.range.end}`
      : `${candidate.category}:${candidate.ruleId}:${candidate.statement}`;
    if (seen.has(uniqueKey)) continue;
    seen.add(uniqueKey);

    const verified = verifyCandidate(
      sourceText,
      candidate,
      sourceId,
      sourceLabel,
      sourceType,
    );
    requirements.push(verified.requirement);
    verifications.push(verified.verification);
    candidateRuleIds.set(candidate.id, candidate.ruleId);
  }

  const resolved = addConflictGroups(
    requirements,
    verifications,
    candidateRuleIds,
  );
  const requirementById = new Map(
    resolved.requirements.map((requirement) => [requirement.id, requirement]),
  );
  const clarificationQuestions: ClarificationQuestion[] = [];
  const askedConflicts = new Set<string>();
  for (const verification of resolved.verifications) {
    const requirement = requirementById.get(verification.requirementId);
    if (!requirement) continue;

    const needsClarification =
      verification.decision === "unclear" ||
      (verification.decision === "rejected" &&
        (!verification.checks.sourceQuotation.passed ||
          !verification.checks.numericalConsistency.passed));
    if (!needsClarification) continue;
    if (
      requirement.conflictGroupId &&
      askedConflicts.has(requirement.conflictGroupId)
    ) {
      continue;
    }
    if (requirement.conflictGroupId) {
      askedConflicts.add(requirement.conflictGroupId);
    }

    clarificationQuestions.push({
      id: `clarification-${requirement.id}`,
      requirementId: requirement.id,
      prompt: requirement.conflictGroupId
        ? `Which statement about ${requirement.statement.replace(/^[^:]+:\s*/, "")} is correct?`
        : `Should "${requirement.statement}" be included as a requirement?`,
      reason: verification.explanation,
      status: "open",
      createdAt: new Date().toISOString(),
    });
  }

  const presentCategories = new Set(
    resolved.requirements.map((requirement) => requirement.category),
  );
  const allCategories = new Set<RequirementCategory>([
    ...SUPPORTED_CATEGORIES,
    ...categories,
  ]);
  for (const category of allCategories) {
    if (!presentCategories.has(category)) {
      resolved.requirements.push(missingRequirement(category));
    }
  }

  return {
    sourceId,
    requirements: resolved.requirements,
    verifications: resolved.verifications,
    clarificationQuestions,
  };
}

export function analyzeBrief(
  sourceText: string,
  rules: readonly AnalyzerRule[] = DEFAULT_RULES,
  sourceId = "client-message",
  sourceLabel = "Original client message",
  sourceType: EvidenceSourceType = "client_message",
): BriefAnalysis {
  const candidates: RequirementCandidate[] = [];
  for (const rule of rules) {
    const pattern = new RegExp(
      rule.pattern.source,
      rule.pattern.flags.includes("g")
        ? rule.pattern.flags
        : `${rule.pattern.flags}g`,
    );
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(sourceText)) !== null) {
      if (!match[0].length) {
        pattern.lastIndex += 1;
        continue;
      }
      candidates.push(createCandidate(sourceText, rule, match));
    }
  }
  return finalizeCandidates(
    sourceText,
    candidates,
    rules.map((rule) => rule.category),
    sourceId,
    sourceLabel,
    sourceType,
  );
}

export function verifySuggestions(
  sourceText: string,
  suggestions: readonly RequirementSuggestion[],
  sourceId = "client-message",
  sourceLabel = "Original client message",
  sourceType: EvidenceSourceType = "client_message",
): BriefAnalysis {
  const candidates = suggestions.map((suggestion, index) => {
    const start =
      suggestion.quotation.length > 0
        ? sourceText.indexOf(suggestion.quotation)
        : -1;
    const range =
      start >= 0
        ? { start, end: start + suggestion.quotation.length }
        : undefined;
    const ruleId = `${suggestion.category}:${suggestion.anchor.toLowerCase()}`;
    return {
      ...suggestion,
      id: `gemini-${index}-${suggestion.category}`,
      ruleId,
      ...(range ? { range } : {}),
    };
  });
  return finalizeCandidates(
    sourceText,
    candidates,
    suggestions.map((suggestion) => suggestion.category),
    sourceId,
    sourceLabel,
    sourceType,
  );
}
