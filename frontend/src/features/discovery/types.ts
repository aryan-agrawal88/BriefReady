export type DiscoveryStatus =
  | "draft"
  | "shared"
  | "partially_answered"
  | "completed";

export type DiscoveryQuestionType =
  | "single_choice"
  | "multiple_choice"
  | "text";

export interface ConditionalRule {
  questionId: string;
  /** Shows this question when the referenced answer includes any of these values. */
  equalsAny: string[];
}

export interface DiscoveryQuestion {
  id: string;
  section: string;
  prompt: string;
  helperText: string;
  example?: string;
  type: DiscoveryQuestionType;
  options?: string[];
  required: boolean;
  allowOtherText?: boolean;
  condition?: ConditionalRule;
  /** Category tag preserved when converting answers into requirements. */
  category:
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
    | "other";
}

export interface DiscoveryAnswer {
  questionId: string;
  selectedOptions?: string[];
  textValue?: string;
  answeredAt: string;
}

export interface DiscoveredSummary {
  productType: string;
  detectedDomain:
    | "ecommerce"
    | "food_hospitality"
    | "portfolio"
    | "saas_webapp"
    | "service_booking"
    | "landing_page"
    | "general";
  purpose: string;
  targetAudience: string;
  knownRequirements: string[];
  assumptionsToAvoid: string[];
}

export interface DiscoveryResponseAnalysis {
  confirmed: Array<{
    questionId: string;
    prompt: string;
    category: DiscoveryQuestion["category"];
    answerText: string;
    statement: string;
    answeredAt: string;
  }>;
  unansweredRequired: DiscoveryQuestion[];
  unansweredOptional: DiscoveryQuestion[];
  missingDetails: string[];
  conflicts: Array<{
    title: string;
    detail: string;
    questionIds: string[];
  }>;
  assumptions: string[];
  synthesizedBrief: string;
}

export interface DiscoveryProject {
  id: string;
  name: string;
  initialIdea: string;
  clientName?: string;
  summary: DiscoveredSummary;
  questions: DiscoveryQuestion[];
  answers: Record<string, DiscoveryAnswer>;
  status: DiscoveryStatus;
  shareToken: string;
  isSample?: boolean;
  syncedProjectId?: string;
  backendQuestionnaireId?: string;
  publicShareUrl?: string;
  expiresAt?: string | null;
  revokedAt?: string | null;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
