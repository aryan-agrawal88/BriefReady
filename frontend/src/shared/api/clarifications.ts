import { z } from "zod";
import { requestJson } from "./client";

export const clarificationAnswerRecordSchema = z.object({
  id: z.string().uuid(),
  questionId: z.string().uuid(),
  answer: z.string(),
  sourceLabel: z.string(),
  answeredAt: z.string(),
});

export const clarificationQuestionRecordSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  requirementId: z.string().uuid().nullable().optional(),
  prompt: z.string(),
  reason: z.string(),
  status: z.enum(["open", "answered", "dismissed"]),
  answers: z.array(clarificationAnswerRecordSchema),
  createdAt: z.string(),
});

export type ClarificationAnswerRecord = z.infer<
  typeof clarificationAnswerRecordSchema
>;
export type ClarificationQuestionRecord = z.infer<
  typeof clarificationQuestionRecordSchema
>;

const clarificationPageSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(clarificationQuestionRecordSchema),
});

export function listClarifications(page = 1) {
  return requestJson(
    `/clarifications/?page=${page}`,
    {},
    clarificationPageSchema,
  );
}

export function createClarificationQuestion(input: {
  projectId: string;
  requirementId?: string | null;
  prompt: string;
  reason: string;
  status?: "open" | "dismissed";
}) {
  return requestJson(
    "/clarifications/",
    { method: "POST", body: input },
    clarificationQuestionRecordSchema,
  );
}

export function submitClarificationAnswer(
  questionId: string,
  input: {
    answer: string;
    sourceLabel: string;
  },
) {
  return requestJson(
    `/clarifications/${encodeURIComponent(questionId)}/answers/`,
    { method: "POST", body: input },
    clarificationAnswerRecordSchema,
  );
}
