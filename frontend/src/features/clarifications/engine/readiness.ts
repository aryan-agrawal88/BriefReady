import type { Requirement } from "../../../shared/contracts";
import type { ReadinessMetrics } from "./types";

const DOUBLE_WEIGHT_CATEGORIES = new Set([
  "deliverable",
  "deadline",
  "content_responsibility",
  "acceptance_criteria",
]);

export function calculateReadiness(
  requirements: Requirement[],
  unresolvedQuestionCount: number,
): ReadinessMetrics {
  if (requirements.length === 0) {
    return {
      score: null,
      status: "not_ready",
      totalApplicablePoints: 0,
      resolvedPoints: 0,
      unresolvedPoints: 0,
      unresolvedQuestionCount: 0,
      blocks: { resolved: 0, unresolved: 0, neutral: 64 },
      calculatedAt: new Date().toISOString(),
    };
  }

  const points = requirements.map((requirement) => ({
    requirement,
    weight:
      requirement.weight *
      (DOUBLE_WEIGHT_CATEGORIES.has(requirement.category) ? 2 : 1),
  }));
  const totalApplicablePoints = points.reduce(
    (total, item) => total + item.weight,
    0,
  );
  const resolvedPoints = points
    .filter((item) => item.requirement.status === "confirmed")
    .reduce((total, item) => total + item.weight, 0);
  const unresolvedPoints = totalApplicablePoints - resolvedPoints;
  const score =
    totalApplicablePoints === 0
      ? null
      : Math.round((resolvedPoints / totalApplicablePoints) * 100);
  const resolved = Math.round((resolvedPoints / totalApplicablePoints) * 64);
  const unresolved = 64 - resolved;

  return {
    score,
    status:
      unresolvedQuestionCount === 0 && unresolvedPoints === 0
        ? "ready"
        : unresolvedPoints === 0
          ? "needs_clarification"
          : "not_ready",
    totalApplicablePoints,
    resolvedPoints,
    unresolvedPoints,
    unresolvedQuestionCount,
    blocks: { resolved, unresolved, neutral: 0 },
    calculatedAt: new Date().toISOString(),
  };
}
