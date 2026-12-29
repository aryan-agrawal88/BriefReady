import { create } from "zustand";
import type { Identifier } from "../contracts";

export type AnalysisStatus = "idle" | "analyzing" | "complete" | "error";

interface WorkspaceState {
  sourceText: string;
  analysisStatus: AnalysisStatus;
  selectedRequirementId: Identifier | null;
  setSourceText: (sourceText: string) => void;
  setAnalysisStatus: (analysisStatus: AnalysisStatus) => void;
  selectRequirement: (requirementId: Identifier | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  sourceText: "",
  analysisStatus: "idle",
  selectedRequirementId: null,
  setSourceText: (sourceText) => set({ sourceText }),
  setAnalysisStatus: (analysisStatus) => set({ analysisStatus }),
  selectRequirement: (selectedRequirementId) => set({ selectedRequirementId }),
}));
