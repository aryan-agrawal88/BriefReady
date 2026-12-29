import { describe, expect, it } from "vitest";
import type { Requirement } from "../../../shared/contracts";
import { selectAdaptiveQuestions } from "./adaptiveQuestions";
import { calculateReadiness } from "./readiness";
import { clearSession, loadSession, saveSession } from "./session";
import type { AnswerRecord } from "./types";

const requirement = (
  id: string,
  category: Requirement["category"],
  status: Requirement["status"],
  statement: string,
): Requirement =>
  ({
    id,
    category,
    status,
    statement,
    explanation: "Test requirement",
    weight: 1,
    evidence: status === "confirmed" ? [{
      id: `evidence-${id}`,
      sourceType: "client_message",
      sourceId: "source",
      sourceLabel: "Client",
      quotation: statement,
      recordedAt: "2026-01-01T00:00:00Z",
    }] : [],
  }) as Requirement;

const answer = (
  requirementId: string,
  questionId: string,
  resolutionStatus: AnswerRecord["resolutionStatus"],
): AnswerRecord => ({
  id: `answer-${requirementId}`,
  questionId,
  requirementId,
  answer: resolutionStatus === "resolved" ? "Accepted" : "",
  answerType: "text",
  sourceLabel: "Clarification answer",
  answeredAt: "2026-01-01T00:00:00Z",
  sourceType: "clarification_answer",
  resolutionStatus,
  evidenceQuotation: "",
});

describe("adaptive clarification engine", () => {
  it("selects only questions applicable to unresolved requirements", () => {
    const requirements = [
      requirement("delivery", "deliverable", "missing", "A website"),
      requirement("deadline", "deadline", "confirmed", "By June"),
    ];
    const questions = selectAdaptiveQuestions(requirements, []);
    expect(questions.map((question) => question.category)).toEqual([
      "deliverable",
    ]);
  });

  it("does not duplicate answered or skipped requirements", () => {
    const requirements = [
      requirement("delivery", "deliverable", "missing", "A website"),
    ];
    const answered = answer(
      "delivery",
      "deliverable-definition:delivery",
      "resolved",
    );
    expect(selectAdaptiveQuestions(requirements, [answered])).toEqual([]);

    const skipped = answer(
      "delivery",
      "deliverable-definition:delivery",
      "skipped",
    );
    expect(selectAdaptiveQuestions(requirements, [skipped])).toEqual([]);
  });

  it("preserves undecided requirements as unresolved", () => {
    const requirements = [
      requirement("delivery", "deliverable", "missing", "A website"),
    ];
    const undecided = answer(
      "delivery",
      "deliverable-definition:delivery",
      "undecided",
    );
    expect(selectAdaptiveQuestions(requirements, [undecided])).toEqual([]);
    expect(calculateReadiness(requirements, 1).unresolvedPoints).toBeGreaterThan(0);
  });

  it("withholds payment questions when payment is excluded", () => {
    const requirements = [
      requirement("payment", "payment", "missing", "No payment processing"),
    ];
    expect(selectAdaptiveQuestions(requirements, [])).toEqual([]);
  });

  it("uses double weight for critical categories", () => {
    const requirements = [
      requirement("delivery", "deliverable", "missing", "A website"),
      requirement("design", "design_preference", "confirmed", "Minimal"),
    ];
    const metrics = calculateReadiness(requirements, 1);
    expect(metrics.totalApplicablePoints).toBe(3);
    expect(metrics.resolvedPoints).toBe(1);
  });

  it("returns neutral 64-block allocation for empty projects", () => {
    expect(calculateReadiness([], 0).blocks).toEqual({
      resolved: 0,
      unresolved: 0,
      neutral: 64,
    });
  });

  it("restores versioned local sessions and rejects outdated data", () => {
    const requirements = [
      requirement("delivery", "deliverable", "missing", "A website"),
    ];
    const session = {
      version: 1 as const,
      projectId: "bakery",
      requirements,
      answers: [],
      history: [],
      currentQuestionId: null,
      readiness: calculateReadiness(requirements, 1),
      savedAt: "2026-01-01T00:00:00Z",
    };
    saveSession(session);
    expect(loadSession("bakery")?.projectId).toBe("bakery");

    localStorage.setItem(
      "briefready.clarification-session",
      JSON.stringify({ ...session, version: 0 }),
    );
    expect(loadSession("bakery")).toBeNull();
    clearSession();
  });
});
