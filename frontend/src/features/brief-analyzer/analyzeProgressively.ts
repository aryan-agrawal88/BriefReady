import { analyzeBrief } from "./engine/analyzeBrief";
import {
  analyzeWithOptionalGemini,
  geminiFallbackMessage,
} from "./analyzeWithOptionalGemini";
import type { AnalysisOutcome } from "./analyzeWithOptionalGemini";

export const GEMINI_PROGRESSIVE_TIMEOUT_MS = 2_000;

export interface ProgressiveAnalysisOutcome {
  initial: AnalysisOutcome;
  later?: Promise<AnalysisOutcome>;
}

export async function analyzeProgressively(
  sourceText: string,
  externalProcessingConsent: boolean,
): Promise<ProgressiveAnalysisOutcome> {
  if (!externalProcessingConsent) {
    return {
      initial: await analyzeWithOptionalGemini(sourceText, false),
    };
  }

  const later = analyzeWithOptionalGemini(sourceText, true).catch((error) => ({
    analysis: analyzeBrief(sourceText),
    fallbackMessage: geminiFallbackMessage(error),
  }));
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<{ kind: "timeout" }>((resolve) => {
    timeoutId = setTimeout(
      () => resolve({ kind: "timeout" }),
      GEMINI_PROGRESSIVE_TIMEOUT_MS,
    );
  });
  const first = await Promise.race([
    later.then((outcome) => ({ kind: "gemini" as const, outcome })),
    timedOut,
  ]);
  if (timeoutId !== undefined) clearTimeout(timeoutId);

  if (first.kind === "gemini") {
    return { initial: first.outcome };
  }

  return {
    initial: { analysis: analyzeBrief(sourceText) },
    later,
  };
}
