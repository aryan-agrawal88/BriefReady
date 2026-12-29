import { create } from "zustand";
import type { Identifier, ReadinessState } from "../contracts";

export type AnalysisStatus = "idle" | "analyzing" | "complete" | "error";

interface WorkspaceState {
  sourceText: string;
  analysisStatus: AnalysisStatus;
  selectedRequirementId: Identifier | null;
  readiness: ReadinessState | null;
  setSourceText: (sourceText: string) => void;
  setAnalysisStatus: (analysisStatus: AnalysisStatus) => void;
  selectRequirement: (requirementId: Identifier | null) => void;
  setReadiness: (readiness: ReadinessState | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  sourceText: "",
  analysisStatus: "idle",
  selectedRequirementId: null,
  readiness: null,
  setSourceText: (sourceText) => set({ sourceText }),
  setAnalysisStatus: (analysisStatus) => set({ analysisStatus }),
  selectRequirement: (selectedRequirementId) => set({ selectedRequirementId }),
  setReadiness: (readiness) => set({ readiness }),
}));
