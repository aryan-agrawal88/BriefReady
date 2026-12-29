import { z } from "zod";
import { requestJson } from "./client";

const conditionSchema = z.object({
  questionId: z.string(),
  equalsAny: z.array(z.string()),
});

export const discoveryQuestionSchema = z.object({
  id: z.string(),
  section: z.string(),
  prompt: z.string(),
  helperText: z.string().default(""),
  example: z.string().optional(),
  type: z.enum(["single_choice", "multiple_choice", "text"]),
  options: z.array(z.string()).optional(),
  required: z.boolean(),
  allowOtherText: z.boolean().optional(),
  condition: conditionSchema.optional(),
  category: z.string(),
});

export const discoveryAnswerSchema = z.object({
  questionId: z.string(),
  selectedOptions: z.array(z.string()).optional(),
  textValue: z.string().optional(),
  answeredAt: z.string(),
});

export const clientQuestionnaireRecordSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string(),
  clientName: z.string(),
  initialIdea: z.string(),
  summary: z.record(z.string(), z.unknown()),
  questions: z.array(discoveryQuestionSchema),
  answers: z.record(z.string(), discoveryAnswerSchema),
  status: z.enum(["draft", "shared", "partially_answered", "completed"]),
  expiresAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ClientQuestionnaireRecord = z.infer<
  typeof clientQuestionnaireRecordSchema
>;

const questionnairePageSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(clientQuestionnaireRecordSchema),
});

export const questionnaireCreateResponseSchema = z.object({
  questionnaire: clientQuestionnaireRecordSchema,
  token: z.string().min(1),
  url: z.string(),
});

export type QuestionnaireCreateResponse = z.infer<
  typeof questionnaireCreateResponseSchema
>;

export const publicQuestionnaireSchema = z.object({
  title: z.string(),
  clientName: z.string(),
  questions: z.array(discoveryQuestionSchema),
  answers: z.record(z.string(), discoveryAnswerSchema),
  status: z.enum(["draft", "shared", "partially_answered", "completed"]),
  expiresAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export type PublicQuestionnairePayload = z.infer<
  typeof publicQuestionnaireSchema
>;

export function listQuestionnaires(page = 1) {
  return requestJson(
    `/questionnaires/?page=${page}`,
    {},
    questionnairePageSchema,
  );
}

export function getQuestionnaire(id: string) {
  return requestJson(
    `/questionnaires/${encodeURIComponent(id)}/`,
    {},
    clientQuestionnaireRecordSchema,
  );
}

export function publishQuestionnaire(input: {
  projectId: string;
  title: string;
  clientName?: string;
  initialIdea?: string;
  summary?: Record<string, unknown>;
  questions: unknown[];
  expiresAt?: string | null;
}) {
  return requestJson(
    "/questionnaires/",
    { method: "POST", body: input },
    questionnaireCreateResponseSchema,
  );
}

export function updateQuestionnaire(
  id: string,
  input: {
    title?: string;
    clientName?: string;
    questions?: unknown[];
    expectedUpdatedAt?: string | null;
  },
) {
  return requestJson(
    `/questionnaires/${encodeURIComponent(id)}/`,
    { method: "PATCH", body: input },
    clientQuestionnaireRecordSchema,
  );
}

export function regenerateQuestionnaire(
  id: string,
  input: { expiresAt?: string | null } = {},
) {
  return requestJson(
    `/questionnaires/${encodeURIComponent(id)}/regenerate/`,
    { method: "POST", body: input },
    questionnaireCreateResponseSchema,
  );
}

export function revokeQuestionnaire(id: string) {
  return requestJson(
    `/questionnaires/${encodeURIComponent(id)}/revoke/`,
    { method: "POST", body: {} },
    clientQuestionnaireRecordSchema,
  );
}

export function getPublicQuestionnaire(token: string) {
  return requestJson(
    `/client-questionnaire/${encodeURIComponent(token)}/`,
    {},
    publicQuestionnaireSchema,
  );
}

export function submitPublicQuestionnaireAnswers(
  token: string,
  input: {
    answers: Record<string, unknown>;
    mode: "save" | "submit";
  },
) {
  return requestJson(
    `/client-questionnaire/${encodeURIComponent(token)}/`,
    { method: "POST", body: input },
    publicQuestionnaireSchema,
  );
}
