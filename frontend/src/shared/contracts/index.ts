export type Identifier = string;
export type ISODateTime = string;
export type RequirementStatus = "confirmed" | "unclear" | "missing";
export type VerificationDecision = "accepted" | "rejected" | "unclear";

export type RequirementCategory =
  | "project_type"
  | "deliverable"
  | "page"
  | "feature"
  | "design_preference"
  | "budget"
  | "deadline"
  | "content_responsibility"
  | "payment"
  | "authentication"
  | "integration"
  | "acceptance_criteria"
  | "other"
  | (string & {});

export type EvidenceSourceType = "client_message" | "clarification_answer";

export interface SourceRange {
  /** Zero-based UTF-16 code-unit offsets, with an exclusive end. */
  start: number;
  end: number;
}

export interface RequirementSuggestion {
  category: RequirementCategory;
  statement: string;
  anchor: string;
  quotation: string;
  weight: number;
}

export interface Evidence {
  id: Identifier;
  sourceType: EvidenceSourceType;
  sourceId: Identifier;
  sourceLabel: string;
  quotation: string;
  range?: SourceRange;
  recordedAt: ISODateTime;
}

interface RequirementBase {
  id: Identifier;
  projectId?: Identifier;
  category: RequirementCategory;
  statement: string;
  explanation: string;
  weight: number;
  conflictGroupId?: Identifier;
  verification?: VerificationResult;
  createdAt?: ISODateTime;
  updatedAt?: ISODateTime;
}

export interface ConfirmedRequirement extends RequirementBase {
  status: "confirmed";
  evidence: [Evidence, ...Evidence[]];
}

export interface UnclearRequirement extends RequirementBase {
  status: "unclear";
  evidence: Evidence[];
}

export interface MissingRequirement extends RequirementBase {
  status: "missing";
  evidence: [];
}

export type Requirement =
  | ConfirmedRequirement
  | UnclearRequirement
  | MissingRequirement;

export interface VerificationCheck {
  passed: boolean;
  explanation: string;
}

export interface VerificationChecks {
  sourceQuotation: VerificationCheck;
  numericalConsistency: VerificationCheck;
  negation: VerificationCheck;
  uncertainty: VerificationCheck;
}

export interface VerificationResult {
  requirementId: Identifier;
  decision: VerificationDecision;
  checks: VerificationChecks;
  evidence: Evidence[];
  explanation: string;
  verifiedAt: ISODateTime;
}

export interface ClarificationQuestion {
  id: Identifier;
  projectId?: Identifier;
  requirementId?: Identifier;
  prompt: string;
  reason: string;
  status: "open" | "answered" | "dismissed";
  answers?: ClarificationAnswer[];
  createdAt: ISODateTime;
}

export interface ClarificationAnswer {
  id: Identifier;
  questionId: Identifier;
  requirementId?: Identifier;
  answer: string;
  sourceLabel: string;
  answeredAt: ISODateTime;
  sourceType?: EvidenceSourceType;
  resolutionStatus?: "resolved" | "undecided" | "skipped";
}

export interface ReadinessState {
  score: number;
  status: "not_ready" | "needs_clarification" | "ready";
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  calculatedAt: ISODateTime;
  blocks?: {
    resolved: number;
    unresolved: number;
    neutral: number;
  };
}

export interface Project {
  id: Identifier;
  name: string;
  description?: string;
  ownerId?: Identifier;
  guestSessionId?: Identifier;
  version: number;
  requirements?: Requirement[];
  source?: ProjectSource | null;
  readiness?: ReadinessState;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ProjectSource {
  id: Identifier;
  revision: number;
  sourceLabel: string;
  sourceText: string;
  createdAt: ISODateTime;
}

export interface PrototypeConfigurationData {
  pages: Array<{
    id: Identifier;
    name: string;
    path: string;
    requirementIds: Identifier[];
  }>;
  theme?: {
    name?: string;
    tokens?: Record<string, string>;
  };
  metadata?: Record<string, unknown>;
}

export interface PrototypeConfiguration {
  id: Identifier;
  projectId: Identifier;
  version: number;
  configuration: PrototypeConfigurationData;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}
