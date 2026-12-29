import type {
  ClarificationQuestion,
  RequirementCategory,
  Requirement,
  RequirementSuggestion,
  VerificationResult,
  SourceRange,
} from "../../../shared/contracts";

export interface AnalyzerRule {
  id: string;
  category: RequirementCategory;
  weight: number;
  pattern: RegExp;
  describe: (match: RegExpExecArray) => string;
}

export interface RequirementCandidate {
  id: string;
  ruleId: string;
  category: RequirementCategory;
  statement: string;
  anchor: string;
  quotation: string;
  range?: SourceRange;
  weight: number;
}

export type GeminiCandidateSuggestion = RequirementSuggestion;

export interface VerifiedCandidate {
  requirement: Requirement;
  verification: VerificationResult;
}

export interface BriefAnalysis {
  sourceId: string;
  requirements: Requirement[];
  verifications: VerificationResult[];
  clarificationQuestions: ClarificationQuestion[];
}
