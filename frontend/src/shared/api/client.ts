import { z } from "zod";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

function responseMessage(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const error = (payload as Record<string, unknown>).error;
  if (typeof error !== "object" || error === null) return undefined;
  const details = (error as Record<string, unknown>).details;
  if (typeof details === "string") return details;
  if (details !== undefined) return JSON.stringify(details);
  return undefined;
}

function csrfToken(): string | undefined {
  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("csrftoken="));
  return cookie?.slice("csrftoken=".length);
}

export async function requestJson<T>(
  path: string,
  options: ApiRequestOptions = {},
  schema?: z.ZodType<T>,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  if (options.method && !["GET", "HEAD", "OPTIONS"].includes(options.method)) {
    const token = csrfToken();
    if (token) headers.set("X-CSRFToken", token);
  }

  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "/api";
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    body,
    headers,
    credentials: "include",
  });

  const responseText = await response.text();
  let payload: unknown;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      payload = responseText;
    }
  }
  if (!response.ok) {
    throw new ApiError(
      responseMessage(payload) ?? `Request failed with status ${response.status}`,
      response.status,
      payload,
    );
  }
  return schema ? schema.parse(payload) : (payload as T);
}
