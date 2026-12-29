import { z } from "zod";
import { requestJson } from "./client";

const savedPrototypeSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    version: z.number(),
    configuration: z.record(z.string(), z.unknown()),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

const projectShareSchema = z
  .object({
    share: z.object({ id: z.string() }).passthrough(),
    token: z.string(),
    url: z
      .string()
      .url()
      .refine((value) => ["http:", "https:"].includes(new URL(value).protocol)),
  })
  .passthrough();

export function savePrototypeConfiguration(
  projectId: string,
  configuration: Record<string, unknown>,
) {
  return requestJson(
    "/prototypes/",
    {
      method: "POST",
      body: { projectId, configuration },
    },
    savedPrototypeSchema,
  );
}

export function createProjectShare(projectId: string) {
  return requestJson(
    "/shares/",
    {
      method: "POST",
      body: { projectId },
    },
    projectShareSchema,
  );
}

export function revokeProjectShare(shareId: string) {
  return requestJson(
    `/shares/${encodeURIComponent(shareId)}/revoke/`,
    { method: "POST", body: {} },
  );
}
