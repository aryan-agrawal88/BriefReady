export { StartProjectPage } from "./StartProjectPage";
export { DiscoveryBuilderPage } from "./DiscoveryBuilderPage";
export { ClientQuestionnairePage } from "./ClientQuestionnairePage";
export { useDiscoveryStore } from "./discoveryStore";
export {
  generateDiscoveryPlan,
  analyzeDiscoveryResponses,
  isQuestionVisible,
  deriveDiscoveryStatus,
  formatAnswerValue,
} from "./engine";
export type {
  DiscoveryProject,
  DiscoveryQuestion,
  DiscoveryAnswer,
  DiscoveryStatus,
  DiscoveredSummary,
  DiscoveryResponseAnalysis,
} from "./types";
