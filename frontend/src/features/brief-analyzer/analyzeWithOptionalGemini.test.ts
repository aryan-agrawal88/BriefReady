import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWithOptionalGemini } from "./analyzeWithOptionalGemini";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("analyzeWithOptionalGemini", () => {
  it("uses only the deterministic analyzer without external consent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await analyzeWithOptionalGemini("I need login.", false);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(outcome.fallbackMessage).toBeUndefined();
    expect(
      outcome.analysis.requirements.some(
        (requirement) =>
          requirement.status === "confirmed" &&
          requirement.statement.toLowerCase().includes("login"),
      ),
    ).toBe(true);
  });

  it("returns locally analyzed requirements and a clear notice after provider timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: "provider_timeout",
              details: "Gemini did not respond before the server timeout.",
            },
          }),
          { status: 504 },
        ),
      ),
    );

    const outcome = await analyzeWithOptionalGemini("I need login.", true);

    expect(outcome.fallbackMessage).toBe(
      "Gemini timed out. Showing deterministic local analysis instead.",
    );
    expect(
      outcome.analysis.requirements.some(
        (requirement) =>
          requirement.status === "confirmed" &&
          requirement.statement.toLowerCase().includes("login"),
      ),
    ).toBe(true);
  });

  it("uses a specific notice when Gemini is rate limited", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: "provider_rate_limited",
              details: "Gemini is rate limited.",
            },
          }),
          { status: 429 },
        ),
      ),
    );

    const outcome = await analyzeWithOptionalGemini("I need login.", true);

    expect(outcome.fallbackMessage).toBe(
      "Gemini is rate limited. Showing deterministic local analysis instead.",
    );
    expect(
      outcome.analysis.requirements.some(
        (requirement) =>
          requirement.status === "confirmed" &&
          requirement.statement.toLowerCase().includes("login"),
      ),
    ).toBe(true);
  });
});
