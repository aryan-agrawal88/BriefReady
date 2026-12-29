import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, requestJson } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

describe("requestJson", () => {
  it("serializes writes and forwards the CSRF token", async () => {
    document.cookie = "csrftoken=test-token";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "project-1" }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      requestJson<{ id: string }>("/projects", {
        method: "POST",
        body: { name: "Demo" },
      }),
    ).resolves.toEqual({ id: "project-1" });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.body).toBe('{"name":"Demo"}');
    expect(new Headers(options.headers).get("X-CSRFToken")).toBe("test-token");
    expect(options.credentials).toBe("same-origin");
  });

  it("surfaces API failures with status and response details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Not permitted" }), {
          status: 403,
        }),
      ),
    );

    await expect(requestJson("/projects")).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      details: { detail: "Not permitted" },
    } satisfies Partial<ApiError>);
  });
});
