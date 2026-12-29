import { z } from "zod";
import { requestJson } from "./client";

const sourceRangeSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});

const evidenceSchema = z.object({
  id: z.string(),
  sourceType: z.enum(["client_message", "clarification_answer"]),
  sourceId: z.string(),
  sourceLabel: z.string(),
  quotation: z.string(),
  range: sourceRangeSchema.optional(),
  recordedAt: z.string(),
});

const verificationCheckSchema = z.object({
  passed: z.boolean(),
  explanation: z.string(),
});

const verificationSchema = z.object({
  requirementId: z.string(),
  decision: z.enum(["accepted", "rejected", "unclear"]),
  checks: z.object({
    sourceQuotation: verificationCheckSchema,
    numericalConsistency: verificationCheckSchema,
    negation: verificationCheckSchema,
    uncertainty: verificationCheckSchema,
  }),
  evidence: z.array(evidenceSchema),
  explanation: z.string(),
  verifiedAt: z.string(),
});

export const requirementRecordSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  category: z.string(),
  statement: z.string(),
  status: z.enum(["confirmed", "unclear", "missing"]),
  explanation: z.string(),
  weight: z.number().min(0).max(5),
  evidence: z.array(evidenceSchema),
  verification: verificationSchema.nullable().optional(),
  conflictGroupId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type RequirementRecord = z.infer<typeof requirementRecordSchema>;

const requirementPageSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(requirementRecordSchema),
});

export function listRequirements(page = 1) {
  return requestJson(`/requirements/?page=${page}`, {}, requirementPageSchema);
}

export function getRequirement(requirementId: string) {
  return requestJson(
    `/requirements/${encodeURIComponent(requirementId)}/`,
    {},
    requirementRecordSchema,
  );
}

export function createRequirement(input: {
  projectId: string;
  category: string;
  statement: string;
  status: "confirmed" | "unclear" | "missing";
  explanation: string;
  weight: number;
  evidence: z.infer<typeof evidenceSchema>[];
  verification?: z.infer<typeof verificationSchema> | null;
  conflictGroupId?: string;
}) {
  return requestJson(
    "/requirements/",
    { method: "POST", body: input },
    requirementRecordSchema,
  );
}

export function deleteRequirement(requirementId: string): Promise<void> {
  return requestJson(`/requirements/${encodeURIComponent(requirementId)}/`, {
    method: "DELETE",
  });
}
