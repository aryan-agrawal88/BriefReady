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

const detailResponseSchema = z.object({
  detail: z.string(),
});

export type AuthenticatedUser = z.infer<typeof userSchema>;
export type AuthDetailResponse = z.infer<typeof detailResponseSchema>;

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
  remember_me?: boolean;
}): Promise<AuthenticatedUser> {
  await ensureCsrfCookie();
  return requestJson(
    "/auth/login/",
    { method: "POST", body: input },
    userSchema,
  );
}

export async function logoutAccount(): Promise<void> {
  await ensureCsrfCookie();
  await requestJson("/auth/logout/", { method: "POST", body: {} });
}

export async function requestPasswordReset(input: {
  email: string;
}): Promise<AuthDetailResponse> {
  await ensureCsrfCookie();
  return requestJson(
    "/auth/password-reset/",
    { method: "POST", body: input },
    detailResponseSchema,
  );
}

export async function confirmPasswordReset(input: {
  uid: string;
  token: string;
  new_password: string;
}): Promise<AuthDetailResponse> {
  await ensureCsrfCookie();
  return requestJson(
    "/auth/password-reset/confirm/",
    { method: "POST", body: input },
    detailResponseSchema,
  );
}

export function getCurrentUser(): Promise<AuthenticatedUser> {
  return requestJson("/auth/me/", {}, userSchema);
}
