import { z } from "zod";
import { requestJson } from "./client";

export const projectShareSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  permission: z.string(),
  expiresAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
});

export type ProjectShareRecord = z.infer<typeof projectShareSchema>;

const sharePageSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(projectShareSchema),
});

export const shareCreateResponseSchema = z.object({
  share: projectShareSchema,
  token: z.string().min(1),
  url: z.string(),
});

export type ShareCreateResponse = z.infer<typeof shareCreateResponseSchema>;

export const sharedRequirementSchema = z.object({
  category: z.string(),
  statement: z.string(),
  status: z.enum(["confirmed", "unclear", "missing"]),
  explanation: z.string(),
});

export const sharedProjectResponseSchema = z.object({
  project: z.object({
    id: z.string().uuid(),
    name: z.string(),
    description: z.string().nullable().optional(),
    requirements: z.array(sharedRequirementSchema),
  }),
});

export type SharedProjectResponse = z.infer<typeof sharedProjectResponseSchema>;

export function listShares(page = 1) {
  return requestJson(`/shares/?page=${page}`, {}, sharePageSchema);
}

export function createShare(input: {
  projectId: string;
  expiresAt?: string | null;
}) {
  return requestJson(
    "/shares/",
    { method: "POST", body: input },
    shareCreateResponseSchema,
  );
}

export function revokeShare(shareId: string) {
  return requestJson(
    `/shares/${encodeURIComponent(shareId)}/revoke/`,
    { method: "POST", body: {} },
    projectShareSchema,
  );
}

export function getSharedProject(token: string) {
  return requestJson(
    `/shared/${encodeURIComponent(token)}/`,
    {},
    sharedProjectResponseSchema,
  );
}
