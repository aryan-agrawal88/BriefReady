import type { AnswerRecord, ReadinessMetrics } from "./types";
import type { Requirement } from "../../../shared/contracts";

export interface ClarificationSession {
  version: 1;
  projectId: string;
  requirements: Requirement[];
  answers: AnswerRecord[];
  history: string[];
  currentQuestionId: string | null;
  readiness: ReadinessMetrics;
  savedAt: string;
}

const STORAGE_KEY = "briefready.clarification-session";

export function loadSession(projectId: string): ClarificationSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ClarificationSession>;
    if (
      parsed.version !== 1 ||
      parsed.projectId !== projectId ||
      !Array.isArray(parsed.requirements) ||
      !Array.isArray(parsed.answers) ||
      !Array.isArray(parsed.history)
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed as ClarificationSession;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function saveSession(session: ClarificationSession) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // The clarification flow remains usable when browser storage is unavailable.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be disabled by the browser.
  }
}
