import { z } from "zod";
import { requestJson } from "./client";

const userProfileSchema = z
  .object({
    id: z.string().uuid(),
    display_name: z.string(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .nullable();

const userSchema = z
  .object({
    id: z.number().int(),
    username: z.string(),
    email: z.string(),
    profile: userProfileSchema.optional(),
  })
  .strict();

export type AuthenticatedUser = z.infer<typeof userSchema>;

async function ensureCsrfCookie(): Promise<void> {
  await requestJson(
    "/auth/csrf/",
    {},
    z.object({ csrfToken: z.string().min(1) }),
  );
}

export async function registerAccount(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthenticatedUser> {
  await ensureCsrfCookie();
  return requestJson(
    "/auth/register/",
    { method: "POST", body: input },
    userSchema,
  );
}

export async function loginAccount(input: {
  username: string;
  password: string;
}): Promise<AuthenticatedUser> {
  await ensureCsrfCookie();
  return requestJson(
    "/auth/login/",
    { method: "POST", body: input },
    userSchema,
  );
}

export async function logoutAccount(): Promise<void> {
  await requestJson("/auth/logout/", { method: "POST", body: {} });
}

export function getCurrentUser(): Promise<AuthenticatedUser> {
  return requestJson("/auth/me/", {}, userSchema);
}
