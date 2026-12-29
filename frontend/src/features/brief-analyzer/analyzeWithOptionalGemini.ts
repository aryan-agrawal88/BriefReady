import { ApiError } from "../../shared/api/client";
import { analyzeWithGemini } from "../../shared/api/analysis";
import type { RequirementSuggestion } from "../../shared/contracts";
import { analyzeBrief, verifySuggestions } from "./engine/analyzeBrief";
import type { BriefAnalysis } from "./engine/types";

export interface AnalysisOutcome {
  analysis: BriefAnalysis;
  fallbackMessage?: string;
}

export function geminiFallbackMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 504) {
      return "Gemini timed out. Showing deterministic local analysis instead.";
    }
    if (error.status === 503) {
      return "Gemini is unavailable or not configured. Showing deterministic local analysis instead.";
    }
    if (error.status === 429) {
      return "Gemini is rate limited. Showing deterministic local analysis instead.";
    }
    return `Gemini request failed (HTTP ${error.status}). Showing deterministic local analysis instead.`;
  }
  return "Gemini could not be reached. Showing deterministic local analysis instead.";
}

export async function analyzeWithOptionalGemini(
  sourceText: string,
  externalProcessingConsent: boolean,
): Promise<AnalysisOutcome> {
  if (!externalProcessingConsent) {
    return { analysis: analyzeBrief(sourceText) };
  }

  let candidates: RequirementSuggestion[];
  try {
    candidates = (
      await analyzeWithGemini(sourceText, externalProcessingConsent)
    ).candidates;
  } catch (error) {
    return {
      analysis: analyzeBrief(sourceText),
      fallbackMessage: geminiFallbackMessage(error),
    };
  }

  return { analysis: verifySuggestions(sourceText, candidates) };
}
