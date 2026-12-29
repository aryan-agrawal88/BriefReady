import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWithGemini } from "./analysis";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("analyzeWithGemini", () => {
  it("sends consent and validates the structured candidate response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              category: "authentication",
              statement: "Authentication: login",
              anchor: "login",
              quotation: "I need login.",
              weight: 1.2,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      analyzeWithGemini("I need login.", true),
    ).resolves.toMatchObject({
      candidates: [{ anchor: "login" }],
    });
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.body).toBe(
      '{"sourceText":"I need login.","externalProcessingConsent":true}',
    );
  });

  it("rejects malformed candidate JSON at the API boundary", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ candidates: [{ status: "confirmed" }] }), {
          status: 200,
        }),
      ),
    );

    await expect(analyzeWithGemini("I need login.", true)).rejects.toThrow();
  });
});
