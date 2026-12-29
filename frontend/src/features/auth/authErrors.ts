import { ApiError } from "../../shared/api/client";

export interface ParsedAuthError {
  formError?: string;
  fieldErrors: Record<string, string>;
  status?: number;
}

function firstMessage(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const messages = value
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim());
    if (messages.length > 0) return messages.join(" ");
  }
  return undefined;
}

function unwrapDetails(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null) return payload;
  const record = payload as Record<string, unknown>;
  const errorEnvelope = record.error;
  if (typeof errorEnvelope === "object" && errorEnvelope !== null) {
    const details = (errorEnvelope as Record<string, unknown>).details;
    if (details !== undefined) return details;
  }
  return payload;
}

export function parseAuthError(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): ParsedAuthError {
  if (!(error instanceof ApiError)) {
    if (error instanceof TypeError) {
      return {
        formError:
          "Unable to reach the BriefReady server. Check your connection and try again.",
        fieldErrors: {},
      };
    }
    return {
      formError: error instanceof Error && error.message ? error.message : fallback,
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};
  const details = unwrapDetails(error.details);

  if (typeof details === "object" && details !== null && !Array.isArray(details)) {
    const record = details as Record<string, unknown>;
    const general =
      firstMessage(record.detail) ?? firstMessage(record.non_field_errors);

    for (const key of ["username", "email", "password", "new_password", "uid", "token"]) {
      const message = firstMessage(record[key]);
      if (message) fieldErrors[key] = message;
    }

    if (general) {
      return {
        formError: general,
        fieldErrors,
        status: error.status,
      };
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors, status: error.status };
    }
  }

  if (typeof details === "string" && details.trim()) {
    return {
      formError: details.trim(),
      fieldErrors,
      status: error.status,
    };
  }

  if (error.status === 429) {
    return {
      formError:
        "Too many attempts right now. Please wait a moment and try again.",
      fieldErrors,
      status: 429,
    };
  }

  if (error.status === 401 || error.status === 403) {
    return {
      formError: "Your session has expired or you are not signed in.",
      fieldErrors,
      status: error.status,
    };
  }

  if (error.status >= 500) {
    return {
      formError:
        "The server encountered an error while processing your request. Please try again shortly.",
      fieldErrors,
      status: error.status,
    };
  }

  return {
    formError: error.message || fallback,
    fieldErrors,
    status: error.status,
  };
}
