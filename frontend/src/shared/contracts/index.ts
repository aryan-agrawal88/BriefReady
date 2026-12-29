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
  start: number;
  end: number;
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
  requirementIntent: VerificationCheck;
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
  projectId: Identifier;
  requirementId?: Identifier;
  prompt: string;
  reason: string;
  status: "open" | "answered" | "dismissed";
  createdAt: ISODateTime;
}

export interface ClarificationAnswer {
  id: Identifier;
  questionId: Identifier;
  answer: string;
  sourceLabel: string;
  answeredAt: ISODateTime;
}

export interface ReadinessState {
  score: number;
  status: "not_ready" | "needs_clarification" | "ready";
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  calculatedAt: ISODateTime;
}

export interface Project {
  id: Identifier;
  name: string;
  description?: string;
  ownerId?: Identifier;
  guestSessionId?: Identifier;
  version: number;
  requirements: Requirement[];
  readiness?: ReadinessState;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface PrototypeConfiguration {
  id: Identifier;
  projectId: Identifier;
  version: number;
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
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}
