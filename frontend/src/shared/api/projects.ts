import { z } from "zod";
import { requestJson } from "./client";

const projectSourceSchema = z
  .object({
    id: z.string().uuid(),
    revision: z.number().int().positive(),
    sourceLabel: z.string(),
    sourceText: z.string(),
    createdAt: z.string(),
  })
  .strict();

export const projectSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    description: z.string(),
    version: z.number().int().positive(),
    source: projectSourceSchema.nullable(),
    cloudSyncConsentedAt: z.string().nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict();

export type ProjectRecord = z.infer<typeof projectSchema>;

const projectPageSchema = z
  .object({
    count: z.number().int().nonnegative(),
    next: z.string().nullable(),
    previous: z.string().nullable(),
    results: z.array(projectSchema),
  })
  .strict();

export function listProjects(page = 1): Promise<z.infer<typeof projectPageSchema>> {
  return requestJson(`/projects/?page=${page}`, {}, projectPageSchema);
}

export function getProject(projectId: string): Promise<ProjectRecord> {
  return requestJson(
    `/projects/${encodeURIComponent(projectId)}/`,
    {},
    projectSchema,
  );
}

export function createProject(input: {
  name: string;
  description?: string;
  sourceText?: string;
  cloudSyncConsent: true;
}): Promise<ProjectRecord> {
  return requestJson(
    "/projects/",
    { method: "POST", body: input },
    projectSchema,
  );
}

export function updateProject(
  projectId: string,
  input: {
    name?: string;
    description?: string;
    sourceText?: string;
    cloudSyncConsent: true;
  },
): Promise<ProjectRecord> {
  return requestJson(
    `/projects/${encodeURIComponent(projectId)}/`,
    { method: "PATCH", body: input },
    projectSchema,
  );
}
