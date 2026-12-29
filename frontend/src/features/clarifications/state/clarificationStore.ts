import { create } from "zustand";
import type { Evidence, Requirement } from "../../../shared/contracts";
import { useWorkspaceStore } from "../../../shared/state/workspaceStore";
import { selectAdaptiveQuestions } from "../engine/adaptiveQuestions";
import { calculateReadiness } from "../engine/readiness";
import { clearSession, loadSession, saveSession } from "../engine/session";
import type { AdaptiveQuestion, AnswerRecord, ReadinessMetrics } from "../engine/types";

interface ClarificationState {
  projectId: string;
  requirements: Requirement[];
  answers: AnswerRecord[];
  history: string[];
  currentQuestionId: string | null;
  readiness: ReadinessMetrics;
  initialize: (projectId: string, requirements: Requirement[]) => void;
  setRequirements: (requirements: Requirement[]) => void;
  submitAnswer: (
    question: AdaptiveQuestion,
    value: string,
    resolutionStatus: AnswerRecord["resolutionStatus"],
  ) => void;
  revisit: (questionId: string) => void;
  skip: (question: AdaptiveQuestion) => void;
  reset: () => void;
}

const emptyReadiness = () => calculateReadiness([], 0);

function publishReadiness(
  readiness: ReadinessMetrics,
  requirements: Requirement[],
) {
  useWorkspaceStore.getState().setReadiness(
    readiness.score === null
      ? null
      : {
          score: readiness.score,
          status: readiness.status,
          confirmedCount: requirements.filter(
            (requirement) => requirement.status === "confirmed",
          ).length,
          unclearCount: requirements.filter(
            (requirement) => requirement.status === "unclear",
          ).length,
          missingCount: requirements.filter(
            (requirement) => requirement.status === "missing",
          ).length,
          calculatedAt: readiness.calculatedAt,
          blocks: readiness.blocks,
        },
  );
}

export const useClarificationStore = create<ClarificationState>((set, get) => ({
  projectId: "",
  requirements: [],
  answers: [],
  history: [],
  currentQuestionId: null,
  readiness: emptyReadiness(),

  initialize: (projectId, requirements) => {
    const restored = loadSession(projectId);
    const nextRequirements = restored?.requirements ?? requirements;
    const answers = restored?.answers ?? [];
    const history = restored?.history ?? [];
    const questions = selectAdaptiveQuestions(nextRequirements, answers, history);
    const nextReadiness = calculateReadiness(
      nextRequirements,
      questions.length,
    );
    set({
      projectId,
      requirements: nextRequirements,
      answers,
      history,
      currentQuestionId:
        restored?.currentQuestionId ??
        questions[0]?.instanceId ??
        null,
      readiness: nextReadiness,
    });
    publishReadiness(nextReadiness, nextRequirements);
  },

  setRequirements: (requirements) => {
    const { answers, history, projectId } = get();
    const questions = selectAdaptiveQuestions(requirements, answers, history);
    const readiness = calculateReadiness(requirements, questions.length);
    set({ requirements, readiness });
    publishReadiness(readiness, requirements);
    saveSession({
      version: 1,
      projectId,
      requirements,
      answers,
      history,
      currentQuestionId: get().currentQuestionId,
      readiness,
      savedAt: new Date().toISOString(),
    });
  },

  submitAnswer: (question, value, resolutionStatus) => {
    const state = get();
    const recordedAt = new Date().toISOString();
    const id = `clarification:${question.instanceId}:${recordedAt}`;
    const evidence: Evidence = {
      id,
      sourceType: "clarification_answer",
      sourceId: id,
      sourceLabel: "Clarification answer",
      quotation: value,
      recordedAt,
    };
    const answer: AnswerRecord = {
      id,
      questionId: question.instanceId,
      requirementId: question.requirementId,
      answer: value,
      answerType: question.answerType,
      sourceLabel: "Clarification answer",
      answeredAt: recordedAt,
      sourceType: "clarification_answer",
      resolutionStatus,
      evidenceQuotation: value,
    };
    const answers = [...state.answers, answer];
    const history = Array.from(
      new Set([...state.history, question.instanceId]),
    );
    const requirements = state.requirements.map((requirement) => {
      if (requirement.id !== question.requirementId) return requirement;
      if (resolutionStatus !== "resolved") return requirement;
      const evidenceList = [
        ...(requirement.evidence ?? []),
        evidence,
      ];
      return {
        ...requirement,
        status: "confirmed",
        evidence: evidenceList,
        updatedAt: recordedAt,
      } as Requirement;
    });
    const questions = selectAdaptiveQuestions(requirements, answers, history);
    const readiness = calculateReadiness(requirements, questions.length);
    const currentQuestionId =
      questions.find((candidate) => candidate.instanceId !== question.instanceId)
        ?.instanceId ??
      null;
    set({
      answers,
      history,
      requirements,
      readiness,
      currentQuestionId,
    });
    publishReadiness(readiness, requirements);
    saveSession({
      version: 1,
      projectId: state.projectId,
      requirements,
      answers,
      history,
      currentQuestionId,
      readiness,
      savedAt: recordedAt,
    });
  },

  revisit: (questionId) => {
    set({ currentQuestionId: questionId });
  },

  skip: (question) => {
    const state = get();
    const answer: AnswerRecord = {
      id: `clarification:${question.instanceId}:${Date.now()}`,
      questionId: question.instanceId,
      requirementId: question.requirementId,
      answer: "",
      answerType: question.answerType,
      sourceLabel: "Clarification answer",
      answeredAt: new Date().toISOString(),
      sourceType: "clarification_answer",
      resolutionStatus: "skipped",
      evidenceQuotation: "",
    };
    const answers = [...state.answers, answer];
    const history = Array.from(
      new Set([...state.history, question.instanceId]),
    );
    const questions = selectAdaptiveQuestions(
      state.requirements,
      answers,
      history,
    );
    const currentQuestionId =
      questions.find(
        (candidate) => candidate.instanceId !== question.instanceId,
      )?.instanceId ?? null;
    const readiness = calculateReadiness(
      state.requirements,
      questions.length,
    );
    set({
      answers,
      history,
      currentQuestionId,
      readiness,
    });
    publishReadiness(readiness, state.requirements);
    saveSession({
      version: 1,
      projectId: state.projectId,
      requirements: state.requirements,
      answers,
      history,
      currentQuestionId,
      readiness,
      savedAt: answer.answeredAt,
    });
  },

  reset: () => {
    clearSession();
    useWorkspaceStore.getState().setReadiness(null);
    set({
      requirements: [],
      answers: [],
      history: [],
      currentQuestionId: null,
      readiness: emptyReadiness(),
    });
  },
}));
