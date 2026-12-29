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

export const prototypeRecordSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  version: z.number().int().positive(),
  configuration: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PrototypeRecord = z.infer<typeof prototypeRecordSchema>;

const prototypePageSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable(),
  previous: z.string().nullable(),
  results: z.array(prototypeRecordSchema),
});

export function listPrototypes(page = 1) {
  return requestJson(`/prototypes/?page=${page}`, {}, prototypePageSchema);
}

export function getPrototype(prototypeId: string) {
  return requestJson(
    `/prototypes/${encodeURIComponent(prototypeId)}/`,
    {},
    prototypeRecordSchema,
  );
}

export function createPrototype(input: {
  projectId: string;
  configuration: Record<string, unknown>;
}) {
  return requestJson(
    "/prototypes/",
    { method: "POST", body: input },
    prototypeRecordSchema,
  );
}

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
