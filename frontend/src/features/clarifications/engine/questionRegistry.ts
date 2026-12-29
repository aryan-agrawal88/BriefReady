import type { Requirement } from "../../../shared/contracts";
import type { AnswerType, QuestionDefinition } from "./types";

const text = (requirement: Requirement) =>
  `What exact detail should we use for "${requirement.statement}"?`;

const answer = (
  id: string,
  category: Requirement["category"],
  priority: number,
  answerType: AnswerType,
  prompt: (requirement: Requirement) => string,
  applicable: QuestionDefinition["applicable"],
  options?: string[],
): QuestionDefinition => ({
  id,
  category,
  priority,
  answerType,
  prompt,
  options,
  applicable,
  weight: 1,
  reason: (requirement) =>
    `This detail is ${requirement.status} and is needed to define the project reliably.`,
  resolution: "confirm",
});

const unresolved = (requirement: Requirement) =>
  requirement.status === "unclear" || requirement.status === "missing";

const textIncludes = (requirement: Requirement, terms: RegExp) =>
  terms.test(`${requirement.statement} ${requirement.explanation}`);

export const QUESTION_REGISTRY: QuestionDefinition[] = [
  answer(
    "deliverable-definition",
    "deliverable",
    100,
    "text",
    text,
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "deadline-date",
    "deadline",
    95,
    "date",
    () => "What exact delivery date should we commit to?",
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "content-owner",
    "content_responsibility",
    90,
    "single_choice",
    () => "Who will provide the final content and assets?",
    (_requirements, requirement) => unresolved(requirement),
    ["Client", "Freelancer", "Shared responsibility"],
  ),
  answer(
    "acceptance-criteria",
    "acceptance_criteria",
    85,
    "text",
    () => "What should be true for you to accept the finished work?",
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "project-type",
    "project_type",
    80,
    "single_choice",
    () => "What kind of project are we building?",
    (_requirements, requirement) => unresolved(requirement),
    ["Website", "Web app", "Mobile app", "Landing page", "E-commerce"],
  ),
  answer(
    "page-count",
    "page",
    75,
    "number",
    () => "How many pages should the first version include?",
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "feature-detail",
    "feature",
    70,
    "text",
    (requirement) => `What behavior do you expect for ${requirement.statement}?`,
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "design-detail",
    "design_preference",
    65,
    "text",
    () => "Which visual direction should guide the design?",
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "budget-range",
    "budget",
    60,
    "number",
    () => "What is the approved project budget?",
    (_requirements, requirement) => unresolved(requirement),
  ),
  answer(
    "payment-gateway",
    "payment",
    55,
    "single_choice",
    () => "Which payment provider should the checkout use?",
    (requirements, requirement) =>
      unresolved(requirement) &&
      requirements.some(
        (candidate) =>
          candidate.id !== requirement.id &&
          textIncludes(candidate, /\bonline\s+(?:checkout|payment)|\bcheckout\b/i),
      ) &&
      !requirements.some((candidate) =>
        textIncludes(candidate, /\b(?:no|not)\s+(?:online\s+)?(?:payment|checkout)|payment\s+(?:processing\s+)?is\s+excluded/i),
      ),
    ["Stripe", "PayPal", "Other", "Not decided yet"],
  ),
  answer(
    "authentication-detail",
    "authentication",
    50,
    "single_choice",
    () => "How should people sign in?",
    (_requirements, requirement) => unresolved(requirement),
    ["Email and password", "Magic link", "Google", "Not decided yet"],
  ),
  answer(
    "integration-detail",
    "integration",
    45,
    "text",
    (requirement) => `What should ${requirement.statement} connect to?`,
    (_requirements, requirement) => unresolved(requirement),
  ),
];

export const getRegistryQuestion = (id: string) =>
  QUESTION_REGISTRY.find((question) => question.id === id);
