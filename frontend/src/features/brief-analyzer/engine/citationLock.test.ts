import { describe, expect, it } from "vitest";
import { analyzeBrief } from "./analyzeBrief";
import { verifyCandidate } from "./citationLock";
import type { RequirementCandidate } from "./types";

describe("deterministic requirement extraction", () => {
  it("confirms a direct request with an exact source citation", () => {
    const analysis = analyzeBrief("I need login.");
    const requirement = analysis.requirements.find(
      (item) => item.category === "authentication",
    );

    expect(requirement?.status).toBe("confirmed");
    expect(requirement?.evidence[0]).toMatchObject({
      quotation: "login",
      range: { start: 7, end: 12 },
      sourceType: "client_message",
    });
  });

  it("rejects a negated feature without confirming it", () => {
    const analysis = analyzeBrief("I don't need login.");
    const verification = analysis.verifications.find((item) =>
      item.requirementId.includes("feature-login"),
    );

    expect(verification?.decision).toBe("rejected");
    expect(verification?.checks.negation.passed).toBe(false);
    expect(
      analysis.requirements.find((item) => item.id === verification?.requirementId)
        ?.status,
    ).toBe("unclear");
  });

  it("keeps a tentative request unclear", () => {
    const analysis = analyzeBrief("Maybe add login later.");
    const verification = analysis.verifications.find((item) =>
      item.requirementId.includes("feature-login"),
    );

    expect(verification?.decision).toBe("unclear");
    expect(verification?.checks.uncertainty.passed).toBe(false);
    expect(analysis.clarificationQuestions).toHaveLength(1);
  });

  it("does not turn a bare mention into a confirmed requirement", () => {
    const analysis = analyzeBrief("The login is available in the reference site.");
    const verification = analysis.verifications.find((item) =>
      item.requirementId.includes("feature-login"),
    );

    expect(verification?.decision).toBe("unclear");
    expect(
      analysis.requirements.find(
        (item) => item.id === verification?.requirementId,
      )?.status,
    ).toBe("unclear");
  });

  it("isolates negation from a separate positive clause", () => {
    const analysis = analyzeBrief(
      "No login, but I need a photo gallery.",
    );
    const login = analysis.verifications.find((item) =>
      item.requirementId.includes("feature-login"),
    );
    const gallery = analysis.requirements.find(
      (item) => item.category === "feature",
    );

    expect(login?.decision).toBe("rejected");
    expect(gallery?.status).toBe("confirmed");
    expect(gallery?.evidence[0]?.quotation).toBe("photo gallery");
  });

  it("carries explicit request intent across a coordinated list", () => {
    const analysis = analyzeBrief(
      "I need a website with a home page, menu, and photo gallery.",
    );
    const gallery = analysis.requirements.find(
      (item) => item.category === "feature",
    );

    expect(gallery?.status).toBe("confirmed");
    expect(gallery?.evidence[0]?.quotation).toBe("photo gallery");
  });

  it("keeps punctuation-bearing numeric citations exact", () => {
    const analysis = analyzeBrief("Budget is $1,200.");
    const budget = analysis.requirements.find(
      (item) => item.category === "budget",
    );

    expect(budget?.status).toBe("confirmed");
    expect(budget?.statement).toBe("Budget: $1,200");
    expect(budget?.evidence[0]?.quotation).toBe("Budget is $1,200");
  });

  it("marks opposite statements about the same feature as a conflict", () => {
    const analysis = analyzeBrief("I need login. I don't need login.");
    const loginRequirements = analysis.requirements.filter(
      (item) => item.category === "authentication",
    );

    expect(loginRequirements).toHaveLength(2);
    expect(loginRequirements.every((item) => item.status === "unclear")).toBe(
      true,
    );
    expect(
      loginRequirements.every((item) => Boolean(item.conflictGroupId)),
    ).toBe(true);
    expect(analysis.clarificationQuestions).toHaveLength(1);
  });

  it("preserves clarification source labels on their own evidence", () => {
    const analysis = analyzeBrief(
      "I need login.",
      undefined,
      "answer-42",
      "Clarification answer",
      "clarification_answer",
    );
    const authentication = analysis.requirements.find(
      (item) => item.category === "authentication",
    );

    expect(authentication?.evidence[0]).toMatchObject({
      sourceType: "clarification_answer",
      sourceId: "answer-42",
      sourceLabel: "Clarification answer",
    });
  });
});

describe("Citation Lock verification", () => {
  it("passes all four checks for a directly supported requirement", () => {
    const result = analyzeBrief("I need login.");
    const verification = result.verifications.find((item) =>
      item.requirementId.includes("feature-login"),
    );

    expect(verification?.decision).toBe("accepted");
    expect(verification?.checks).toEqual({
      sourceQuotation: expect.objectContaining({ passed: true }),
      numericalConsistency: expect.objectContaining({ passed: true }),
      negation: expect.objectContaining({ passed: true }),
      uncertainty: expect.objectContaining({ passed: true }),
    });
  });

  it("rejects numerical mismatches", () => {
    const sourceText = "I need 5 pages.";
    const candidate: RequirementCandidate = {
      id: "req-page-mismatch",
      ruleId: "page-count",
      category: "page",
      statement: "Page count: 10 pages",
      anchor: "5 pages",
      quotation: "5 pages",
      range: { start: 7, end: 14 },
      weight: 1,
    };

    const result = verifyCandidate(sourceText, candidate);

    expect(result.verification.decision).toBe("rejected");
    expect(
      result.verification.checks.numericalConsistency.passed,
    ).toBe(false);
  });

  it("rejects an unsupported claim even when the cited range is valid", () => {
    const sourceText = "I need a dashboard.";
    const candidate: RequirementCandidate = {
      id: "req-unsupported",
      ruleId: "feature-login",
      category: "authentication",
      statement: "Authentication: login",
      anchor: "login",
      quotation: "dashboard",
      range: { start: 9, end: 18 },
      weight: 1,
    };

    const result = verifyCandidate(sourceText, candidate);

    expect(result.verification.decision).toBe("rejected");
    expect(result.verification.checks.sourceQuotation.passed).toBe(false);
    expect(result.verification.evidence).toHaveLength(0);
  });

  it("does not match feature terms inside larger words", () => {
    const analysis = analyzeBrief("The loginish label is decorative.");
    const featureCandidates = analysis.requirements.filter(
      (item) => item.category === "authentication" && item.status !== "missing",
    );

    expect(featureCandidates).toHaveLength(0);
  });

  it("does not confirm a not-yet-present asset as a requirement", () => {
    const result = analyzeBrief("We don't have a logo yet.");
    const logo = result.requirements.find(
      (item) => item.category === "deliverable",
    );
    const verification = result.verifications.find(
      (item) => item.requirementId.includes("deliverable"),
    );

    expect(logo?.status).toBe("unclear");
    expect(verification?.checks.negation.passed).toBe(false);
    expect(verification?.checks.uncertainty.passed).toBe(false);
  });

  it("uses UTF-16 source ranges after supplementary Unicode characters", () => {
    const source = "😀 I need login.";
    const result = analyzeBrief(source);
    const login = result.requirements.find(
      (item) => item.category === "authentication",
    );

    expect(login?.evidence[0]).toMatchObject({
      quotation: "login",
      range: { start: 10, end: 15 },
    });
    expect(
      source.slice(
        login?.evidence[0]?.range?.start,
        login?.evidence[0]?.range?.end,
      ),
    ).toBe("login");
  });
});
