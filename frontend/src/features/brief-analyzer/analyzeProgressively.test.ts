import { afterEach, describe, expect, it, vi } from "vitest";
import type { BriefAnalysis } from "./engine/types";
import {
  analyzeWithOptionalGemini,
  type AnalysisOutcome,
} from "./analyzeWithOptionalGemini";
import {
  analyzeProgressively,
  GEMINI_PROGRESSIVE_TIMEOUT_MS,
} from "./analyzeProgressively";
import { analyzeBrief } from "./engine/analyzeBrief";

vi.mock("./analyzeWithOptionalGemini", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./analyzeWithOptionalGemini")>();
  return {
    ...original,
    analyzeWithOptionalGemini: vi.fn(),
  };
});

const gemini = vi.mocked(analyzeWithOptionalGemini);
const sourceText = "I need a bakery website with a menu.";

function analysis(sourceId: string): BriefAnalysis {
  return { ...analyzeBrief(sourceText), sourceId };
}

function outcome(sourceId: string): AnalysisOutcome {
  return { analysis: analysis(sourceId) };
}

afterEach(() => {
  gemini.mockReset();
  vi.useRealTimers();
});

describe("analyzeProgressively", () => {
  it("uses a quick Gemini result without showing local results first", async () => {
    gemini.mockResolvedValue(outcome("gemini"));

    const result = await analyzeProgressively(sourceText, true);

    expect(result.initial.analysis.sourceId).toBe("gemini");
    expect(result.later).toBeUndefined();
  });

  it("returns local analysis after two seconds and exposes the pending Gemini result", async () => {
    vi.useFakeTimers();
    let resolveGemini!: (value: AnalysisOutcome) => void;
    gemini.mockReturnValue(
      new Promise<AnalysisOutcome>((resolve) => {
        resolveGemini = resolve;
      }),
    );

    const analysisPromise = analyzeProgressively(sourceText, true);
    await vi.advanceTimersByTimeAsync(GEMINI_PROGRESSIVE_TIMEOUT_MS);
    const result = await analysisPromise;

    expect(result.initial.analysis).toEqual(analyzeBrief(sourceText));
    expect(result.later).toBeDefined();

    resolveGemini(outcome("gemini-later"));
    await expect(result.later).resolves.toEqual(outcome("gemini-later"));
  });

  it("keeps local results and returns a fallback message when the late Gemini reply fails", async () => {
    vi.useFakeTimers();
    let rejectGemini!: (error: Error) => void;
    gemini.mockReturnValue(
      new Promise<AnalysisOutcome>((_resolve, reject) => {
        rejectGemini = reject;
      }),
    );

    const analysisPromise = analyzeProgressively(sourceText, true);
    await vi.advanceTimersByTimeAsync(GEMINI_PROGRESSIVE_TIMEOUT_MS);
    const result = await analysisPromise;

    rejectGemini(new Error("network unavailable"));
    await expect(result.later).resolves.toMatchObject({
      analysis: analyzeBrief(sourceText),
      fallbackMessage:
        "Gemini could not be reached. Showing deterministic local analysis instead.",
    });
  });
});
