import type {
  ClarificationAnswer,
  Requirement,
  RequirementCategory,
} from "../../../shared/contracts";

export type AnswerType =
  | "single_choice"
  | "text"
  | "number"
  | "date"
  | "not_decided";

export interface QuestionDefinition {
  id: string;
  category: RequirementCategory;
  prompt: (requirement: Requirement) => string;
  reason: (requirement: Requirement) => string;
  answerType: AnswerType;
  options?: string[];
  priority: number;
  weight: number;
  applicable: (requirements: Requirement[], requirement: Requirement) => boolean;
  dependencies?: string[];
  validate?: (answer: string) => string | null;
  resolution: "confirm" | "clarify";
}

export interface AdaptiveQuestion extends QuestionDefinition {
  instanceId: string;
  requirementId: string;
  requirementStatement: string;
}

export interface AnswerRecord extends ClarificationAnswer {
  requirementId: string;
  answerType: AnswerType;
  resolutionStatus: "resolved" | "undecided" | "skipped";
  sourceType: "clarification_answer";
  evidenceQuotation: string;
}

export interface ReadinessMetrics {
  score: number | null;
  status: "not_ready" | "needs_clarification" | "ready";
  totalApplicablePoints: number;
  resolvedPoints: number;
  unresolvedPoints: number;
  unresolvedQuestionCount: number;
  blocks: {
    resolved: number;
    unresolved: number;
    neutral: number;
  };
  calculatedAt: string;
}
