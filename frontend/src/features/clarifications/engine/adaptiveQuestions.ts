import type { Requirement } from "../../../shared/contracts";
import { QUESTION_REGISTRY } from "./questionRegistry";
import type { AdaptiveQuestion, AnswerRecord } from "./types";

export function selectAdaptiveQuestions(
  requirements: Requirement[],
  answers: AnswerRecord[],
  _history: string[] = [],
): AdaptiveQuestion[] {
  const closedRequirementIds = new Set(
    answers
      .filter((answer) => answer.resolutionStatus !== "resolved" || answer.answer)
      .map((answer) => answer.requirementId),
  );
  const resolvedRequirementIds = new Set(
    answers
      .filter((answer) => answer.resolutionStatus === "resolved")
      .map((answer) => answer.requirementId),
  );
  const seen = new Set<string>();
  const questions: AdaptiveQuestion[] = [];

  for (const requirement of requirements) {
    if (requirement.status === "confirmed") continue;

    for (const definition of QUESTION_REGISTRY) {
      if (definition.category !== requirement.category) continue;
      if (!definition.applicable(requirements, requirement)) continue;
      if (
        closedRequirementIds.has(requirement.id) &&
        resolvedRequirementIds.has(requirement.id)
      ) {
        continue;
      }
      if (
        answers.some(
          (answer) =>
            answer.requirementId === requirement.id &&
            answer.resolutionStatus !== "resolved",
        )
      ) {
        continue;
      }

      const instanceId = `${definition.id}:${requirement.id}`;
      if (seen.has(instanceId)) continue;

      questions.push({
        ...definition,
        instanceId,
        requirementId: requirement.id,
        requirementStatement: requirement.statement,
      });
      seen.add(instanceId);
    }
  }

  return questions.sort((left, right) => right.priority - left.priority);
}

export function findQuestionByInstanceId(
  requirements: Requirement[],
  _answers: AnswerRecord[],
  instanceId: string,
) {
  const [definitionId, requirementId] = instanceId.split(/:(.+)/);
  const requirement = requirements.find(
    (candidate) => candidate.id === requirementId,
  );
  const definition = QUESTION_REGISTRY.find(
    (candidate) => candidate.id === definitionId,
  );
  if (!requirement || !definition) return undefined;
  return {
    ...definition,
    instanceId,
    requirementId,
    requirementStatement: requirement.statement,
  };
}
