import type { ConfirmedRequirement, RequirementCategory } from "../../../shared/contracts";
import type { z } from "zod";

export interface PrototypeComponentDefinition {
  id: string;
  label: string;
  categories: readonly RequirementCategory[];
  configSchema: z.ZodType;
  matches: (requirement: ConfirmedRequirement, sourceText: string) => boolean;
  renderHtml: (
    requirementIds: readonly string[],
    evidenceIds: readonly string[],
  ) => string;
}

export interface MappedPrototypeComponent {
  definition: PrototypeComponentDefinition;
  requirementIds: string[];
  requirements: ConfirmedRequirement[];
}

export type PrototypeTemplateId =
  | "bakery"
  | "restaurant"
  | "portfolio"
  | "catalogue"
  | "landing"
  | "small-business";

export interface PrototypeTemplate {
  id: PrototypeTemplateId;
  label: string;
  note: string;
  palette: {
    background: string;
    surface: string;
    text: string;
    muted: string;
    accent: string;
  };
}
