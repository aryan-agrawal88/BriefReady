import { create } from "zustand";
import type { ClientQuestionnaireRecord } from "../../shared/api/questionnaires";
import {
  createDiscoveryShareToken,
  deriveDiscoveryStatus,
  generateDiscoveryPlan,
} from "./engine";
import type {
  DiscoveredSummary,
  DiscoveryAnswer,
  DiscoveryProject,
  DiscoveryQuestion,
  DiscoveryStatus,
} from "./types";

const STORAGE_KEY = "briefready.discovery-projects.v1";

function loadProjects(): DiscoveryProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DiscoveryProject[]) : [];
  } catch {
    return [];
  }
}

function saveProjects(projects: DiscoveryProject[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Keep app usable even if storage quota is exceeded or disabled.
  }
}

interface DiscoveryStoreState {
  projects: DiscoveryProject[];
  activeProjectId: string | null;
  createProject: (input: {
    name: string;
    initialIdea: string;
    clientName?: string;
    syncedProjectId?: string;
  }) => DiscoveryProject;
  loadSampleProject: () => DiscoveryProject;
  selectProject: (id: string) => void;
  updateQuestions: (projectId: string, questions: DiscoveryQuestion[]) => void;
  markShared: (projectId: string) => void;
  attachBackendPublication: (
    projectId: string,
    payload: {
      backendQuestionnaireId: string;
      syncedProjectId: string;
      publicShareUrl: string;
      status: DiscoveryStatus;
      expiresAt?: string | null;
      updatedAt?: string;
    },
  ) => void;
  syncFromBackend: (
    projectId: string,
    payload: {
      questions?: DiscoveryQuestion[];
      answers: Record<string, DiscoveryAnswer>;
      status: DiscoveryStatus;
      expiresAt?: string | null;
      revokedAt: string | null;
      submittedAt: string | null;
      updatedAt: string;
    },
  ) => void;
  mergeBackendQuestionnaires: (records: ClientQuestionnaireRecord[]) => void;
  saveAnswers: (
    projectId: string,
    answers: Record<string, DiscoveryAnswer>,
  ) => void;
  deleteProject: (projectId: string) => void;
  getProjectByShareToken: (token: string) => DiscoveryProject | undefined;
}

const initialProjects = loadProjects();

export const useDiscoveryStore = create<DiscoveryStoreState>((set, get) => ({
  projects: initialProjects,
  activeProjectId: initialProjects[0]?.id ?? null,

  createProject: ({ name, initialIdea, clientName, syncedProjectId }) => {
    const now = new Date().toISOString();
    const { summary, questions } = generateDiscoveryPlan(initialIdea);
    const project: DiscoveryProject = {
      id: `disc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      initialIdea: initialIdea.trim(),
      clientName: clientName?.trim() || undefined,
      summary,
      questions,
      answers: {},
      status: "draft",
      shareToken: createDiscoveryShareToken(),
      syncedProjectId,
      createdAt: now,
      updatedAt: now,
    };
    const next = [project, ...get().projects];
    saveProjects(next);
    set({ projects: next, activeProjectId: project.id });
    return project;
  },

  loadSampleProject: () => {
    const existing = get().projects.find((p) => p.isSample);
    if (existing) {
      set({ activeProjectId: existing.id });
      return existing;
    }
    const now = new Date().toISOString();
    const idea =
      "I need a website for my bakery with a home page, menu, photo gallery, and WhatsApp ordering. Budget is $1,200 and I need it by June 15.";
    const { summary, questions } = generateDiscoveryPlan(idea);
    const answers: Record<string, DiscoveryAnswer> = {
      "food-pages": {
        questionId: "food-pages",
        selectedOptions: ["Homepage", "Menu", "Photo gallery", "Contact form"],
        answeredAt: now,
      },
      "food-ordering": {
        questionId: "food-ordering",
        selectedOptions: ["WhatsApp ordering"],
        answeredAt: now,
      },
      "shared-content": {
        questionId: "shared-content",
        selectedOptions: ["Client will provide"],
        answeredAt: now,
      },
      "shared-timeline": {
        questionId: "shared-timeline",
        selectedOptions: ["1–2 months"],
        textValue: "June 15 launch target",
        answeredAt: now,
      },
      "shared-budget": {
        questionId: "shared-budget",
        selectedOptions: ["$1,000 – $3,000"],
        textValue: "$1,200 approved",
        answeredAt: now,
      },
    };
    const sample: DiscoveryProject = {
      id: "sample-golden-crumb-bakery",
      name: "Golden Crumb Bakery (Sample)",
      clientName: "Sample Client",
      initialIdea: idea,
      summary,
      questions,
      answers,
      status: "completed",
      shareToken: "sample-golden-crumb-preview",
      isSample: true,
      createdAt: now,
      updatedAt: now,
    };
    const next = [sample, ...get().projects];
    saveProjects(next);
    set({ projects: next, activeProjectId: sample.id });
    return sample;
  },

  selectProject: (id) => set({ activeProjectId: id }),

  updateQuestions: (projectId, questions) => {
    const now = new Date().toISOString();
    const next = get().projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            questions,
            status: deriveDiscoveryStatus(
              project.status,
              questions,
              project.answers,
            ),
            updatedAt: now,
          }
        : project,
    );
    saveProjects(next);
    set({ projects: next });
  },

  markShared: (projectId) => {
    const now = new Date().toISOString();
    const next = get().projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            status:
              project.status === "draft" ? ("shared" as const) : project.status,
            updatedAt: now,
          }
        : project,
    );
    saveProjects(next);
    set({ projects: next });
  },

  attachBackendPublication: (projectId, payload) => {
    const now = payload.updatedAt ?? new Date().toISOString();
    const next = get().projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            backendQuestionnaireId: payload.backendQuestionnaireId,
            syncedProjectId: payload.syncedProjectId,
            publicShareUrl: payload.publicShareUrl,
            status: payload.status,
            expiresAt: payload.expiresAt ?? project.expiresAt ?? null,
            revokedAt: null,
            updatedAt: now,
          }
        : project,
    );
    saveProjects(next);
    set({ projects: next });
  },

  syncFromBackend: (projectId, payload) => {
    const next = get().projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            questions: payload.questions ?? project.questions,
            answers: payload.answers,
            status: payload.status,
            expiresAt:
              payload.expiresAt !== undefined
                ? payload.expiresAt
                : project.expiresAt,
            revokedAt: payload.revokedAt,
            submittedAt: payload.submittedAt,
            updatedAt: payload.updatedAt,
          }
        : project,
    );
    saveProjects(next);
    set({ projects: next });
  },

  mergeBackendQuestionnaires: (records) => {
    const current = get().projects;
    const byBackendId = new Map(
      current
        .filter((p) => p.backendQuestionnaireId)
        .map((p) => [p.backendQuestionnaireId!, p]),
    );
    const localOnly = current.filter((p) => !p.backendQuestionnaireId);

    const mergedRemote: DiscoveryProject[] = records.map((record) => {
      const existing = byBackendId.get(record.id);
      const fallbackSummary = generateDiscoveryPlan(record.initialIdea).summary;
      const summary = (
        record.summary && Object.keys(record.summary).length > 0
          ? { ...fallbackSummary, ...record.summary }
          : fallbackSummary
      ) as DiscoveredSummary;

      return {
        id: existing?.id ?? `remote-${record.id}`,
        name: record.title,
        clientName: record.clientName || undefined,
        initialIdea: record.initialIdea,
        summary,
        questions: record.questions as DiscoveryQuestion[],
        answers: record.answers as Record<string, DiscoveryAnswer>,
        status: record.status,
        shareToken: existing?.shareToken ?? record.id,
        syncedProjectId: record.projectId,
        backendQuestionnaireId: record.id,
        publicShareUrl: existing?.publicShareUrl,
        expiresAt: record.expiresAt,
        revokedAt: record.revokedAt,
        submittedAt: record.submittedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
    });

    const next = [...localOnly, ...mergedRemote];
    saveProjects(next);
    const currentActive = get().activeProjectId;
    const activeExists = next.some((p) => p.id === currentActive);
    set({
      projects: next,
      activeProjectId: activeExists ? currentActive : (next[0]?.id ?? null),
    });
  },

  saveAnswers: (projectId, answers) => {
    const now = new Date().toISOString();
    const next = get().projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            answers,
            status: deriveDiscoveryStatus(
              project.status,
              project.questions,
              answers,
            ),
            updatedAt: now,
          }
        : project,
    );
    saveProjects(next);
    set({ projects: next });
  },

  deleteProject: (projectId) => {
    const next = get().projects.filter((project) => project.id !== projectId);
    saveProjects(next);
    set({
      projects: next,
      activeProjectId:
        get().activeProjectId === projectId
          ? (next[0]?.id ?? null)
          : get().activeProjectId,
    });
  },

  getProjectByShareToken: (token) =>
    get().projects.find((project) => project.shareToken === token),
}));
