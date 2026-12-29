import { z } from "zod";
import { requestJson } from "./client";

const requirementSuggestionSchema = z
  .object({
    category: z.string().min(1).max(80),
    statement: z.string().min(1).max(500),
    anchor: z.string().min(1).max(120),
    quotation: z.string().min(1).max(1500),
    weight: z.number().min(0).max(5),
  })
  .strict();

const geminiAnalysisResponseSchema = z
  .object({
    candidates: z.array(requirementSuggestionSchema).max(100),
  })
  .strict();

export type GeminiAnalysisResponse = z.infer<
  typeof geminiAnalysisResponseSchema
>;

export function analyzeWithGemini(
  sourceText: string,
  externalProcessingConsent: boolean,
): Promise<GeminiAnalysisResponse> {
  return requestJson(
    "/analysis/analyze/",
    {
      method: "POST",
      body: { sourceText, externalProcessingConsent },
    },
    geminiAnalysisResponseSchema,
  );
}
