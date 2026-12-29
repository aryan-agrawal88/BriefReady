import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { AuthProvider, RouterProvider } from "../auth";
import {
  analyzeDiscoveryResponses,
  ClientQuestionnairePage,
  deriveDiscoveryStatus,
  DiscoveryBuilderPage,
  generateDiscoveryPlan,
  isQuestionVisible,
  StartProjectPage,
  useDiscoveryStore,
} from "./index";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  useDiscoveryStore.setState({ projects: [], activeProjectId: null });
  useWorkspaceStore.getState().setSourceText("");
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

async function waitForText(target: string, timeoutMs = 1500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (container.textContent?.includes(target)) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });
  }
}

describe("discovery engine", () => {
  it("generates domain-tailored questionnaires rather than generic ones", () => {
    const ecom = generateDiscoveryPlan(
      "I want to build an e-commerce website for my clothing brand.",
    );
    expect(ecom.summary.detectedDomain).toBe("ecommerce");
    expect(ecom.summary.productType).toBe("E-commerce Website");
    expect(ecom.questions.some((q) => q.id === "ecom-catalog-size")).toBe(true);

    const bakery = generateDiscoveryPlan(
      "I need a bakery website with a menu and photo gallery.",
    );
    expect(bakery.summary.detectedDomain).toBe("food_hospitality");
    expect(bakery.questions.some((q) => q.id === "food-ordering")).toBe(true);
    expect(bakery.questions.some((q) => q.id === "ecom-catalog-size")).toBe(
      false,
    );
  });

  it("evaluates conditional follow-up questions accurately", () => {
    const { questions } = generateDiscoveryPlan(
      "I want an e-commerce clothing brand store.",
    );
    const paymentMethods = questions.find(
      (q) => q.id === "ecom-payment-methods",
    )!;
    expect(isQuestionVisible(paymentMethods, {})).toBe(false);
    expect(
      isQuestionVisible(paymentMethods, {
        "ecom-selling-mode": {
          questionId: "ecom-selling-mode",
          selectedOptions: ["Enquiry or WhatsApp ordering only"],
          answeredAt: "2026-12-29T12:00:00Z",
        },
      }),
    ).toBe(false);
    expect(
      isQuestionVisible(paymentMethods, {
        "ecom-selling-mode": {
          questionId: "ecom-selling-mode",
          selectedOptions: ["Full online checkout & payment"],
          answeredAt: "2026-12-29T12:00:00Z",
        },
      }),
    ).toBe(true);
  });

  it("analyzes client responses, detects conflicts, and flags assumptions", () => {
    const idea = "I want an e-commerce store for my clothing brand.";
    const { questions } = generateDiscoveryPlan(idea);
    const answers = {
      "ecom-features": {
        questionId: "ecom-features",
        selectedOptions: [
          "Customer accounts & order history",
          "Photo gallery / lookbook",
        ],
        answeredAt: "2026-12-29T12:00:00Z",
      },
      "ecom-accounts-needed": {
        questionId: "ecom-accounts-needed",
        selectedOptions: ["Allow guest checkout"],
        answeredAt: "2026-12-29T12:00:00Z",
      },
      "shared-budget": {
        questionId: "shared-budget",
        selectedOptions: ["Prefer to discuss"],
        answeredAt: "2026-12-29T12:00:00Z",
      },
    };

    const analysis = analyzeDiscoveryResponses(idea, questions, answers);
    expect(analysis.confirmed.length).toBe(2);
    expect(analysis.conflicts.length).toBe(1);
    expect(analysis.conflicts[0].title).toContain("Guest checkout");
    expect(
      analysis.assumptions.some((a) => a.includes("Prefer to discuss")),
    ).toBe(true);
    expect(analysis.unansweredRequired.length).toBeGreaterThan(0);
    expect(deriveDiscoveryStatus("draft", questions, answers)).toBe(
      "partially_answered",
    );
  });
});

describe("StartProjectPage, ClientQuestionnairePage & DiscoveryBuilderPage", () => {
  it("creates a discovery project from a natural-language idea and navigates to /discovery", async () => {
    await act(async () => {
      root.render(
        <RouterProvider>
          <StartProjectPage />
        </RouterProvider>,
      );
    });

    await act(async () => {
      setValue(
        container.querySelector("#disc-project-name") as HTMLInputElement,
        "Aura Threads",
      );
      setValue(
        container.querySelector("#disc-initial-idea") as HTMLTextAreaElement,
        "I want to build an e-commerce website for my clothing brand.",
      );
    });

    await act(async () => {
      (container.querySelector("form") as HTMLFormElement).dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(window.location.pathname).toBe("/discovery");
    expect(useDiscoveryStore.getState().projects[0].name).toBe("Aura Threads");
  });

  it("loads remote backend questionnaire cross-device and saves progress", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/client-questionnaire/remote-tok/")) {
        if (init?.method === "POST") {
          return Promise.resolve(
            jsonResponse({
              title: "Remote Store",
              clientName: "Priya",
              questions: [
                {
                  id: "q1",
                  section: "Basics",
                  prompt: "Launch timeline?",
                  helperText: "Pick one.",
                  type: "single_choice",
                  options: ["1 month", "3 months"],
                  required: true,
                  category: "deadline",
                },
              ],
              answers: {
                q1: {
                  questionId: "q1",
                  selectedOptions: ["1 month"],
                  textValue: "",
                  answeredAt: "2026-12-29T12:00:00Z",
                },
              },
              status: "partially_answered",
              expiresAt: null,
              submittedAt: null,
              updatedAt: "2026-12-29T12:00:00Z",
            }),
          );
        }
        return Promise.resolve(
          jsonResponse({
            title: "Remote Store",
            clientName: "Priya",
            questions: [
              {
                id: "q1",
                section: "Basics",
                prompt: "Launch timeline?",
                helperText: "Pick one.",
                type: "single_choice",
                options: ["1 month", "3 months"],
                required: true,
                category: "deadline",
              },
            ],
            answers: {},
            status: "shared",
            expiresAt: null,
            submittedAt: null,
            updatedAt: "2026-12-29T12:00:00Z",
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(
        <RouterProvider>
          <ClientQuestionnairePage token="remote-tok" />
        </RouterProvider>,
      );
    });
    await waitForText("Launch timeline?");
    expect(container.textContent).not.toContain("Local preview");

    await act(async () => {
      (container.querySelector(".client-option") as HTMLButtonElement).click();
    });
    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save progress"),
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await waitForText("Progress saved securely.");
    expect(container.textContent).toContain("Progress saved securely.");
  });

  it("falls back to local draft when backend returns 404 and records answers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "not found" }, 404)),
    );
    const project = useDiscoveryStore.getState().createProject({
      name: "Aura Threads",
      clientName: "Priya",
      initialIdea: "I want to build an e-commerce website for my clothing brand.",
    });

    await act(async () => {
      root.render(
        <RouterProvider>
          <ClientQuestionnairePage token={project.shareToken} />
        </RouterProvider>,
      );
    });
    await waitForText("Question 1 of");
    expect(container.textContent).toContain("Local preview");

    await act(async () => {
      (container.querySelector(".client-option") as HTMLButtonElement).click();
    });
    expect(useDiscoveryStore.getState().projects[0].status).toBe(
      "partially_answered",
    );
  });

  it("renders DiscoveryBuilderPage summary, editable questions, and responses tab", async () => {
    useDiscoveryStore.getState().createProject({
      name: "Aura Threads",
      initialIdea: "I want to build an e-commerce website for my clothing brand.",
    });

    await act(async () => {
      root.render(
        <RouterProvider>
          <AuthProvider skipInitialFetch>
            <DiscoveryBuilderPage />
          </AuthProvider>
        </RouterProvider>,
      );
    });

    expect(container.textContent).toContain("E-commerce Website");
    expect(container.textContent).toContain("Local draft");

    const responsesTab = Array.from(
      container.querySelectorAll('[role="tab"]'),
    ).find((el) =>
      el.textContent?.includes("Client Responses"),
    ) as HTMLButtonElement;
    await act(async () => {
      responsesTab.click();
    });

    expect(container.textContent).toContain("CONFIRMED FROM CLIENT ANSWERS");
    expect(container.textContent).toContain("STILL MISSING / UNANSWERED");
  });

  it("loads the clearly labelled sample project and supports reordering questions", async () => {
    const sample = useDiscoveryStore.getState().loadSampleProject();
    expect(sample.isSample).toBe(true);
    expect(sample.status).toBe("completed");
    const firstIdBefore = sample.questions[0].id;
    const secondIdBefore = sample.questions[1].id;

    await act(async () => {
      root.render(
        <RouterProvider>
          <AuthProvider skipInitialFetch>
            <DiscoveryBuilderPage />
          </AuthProvider>
        </RouterProvider>,
      );
    });

    expect(container.textContent).toContain("Sample data");
    expect(container.textContent).toContain("RECOMMENDED NEXT STEP");
    expect(container.textContent).toContain("Verify & Analyze Requirements");

    const moveDownBtn = container.querySelector(
      'button[aria-label="Move question 1 down"]',
    ) as HTMLButtonElement;
    await act(async () => {
      moveDownBtn.click();
    });

    const updated = useDiscoveryStore.getState().projects[0];
    expect(updated.questions[0].id).toBe(secondIdBefore);
    expect(updated.questions[1].id).toBe(firstIdBefore);
  });

  it("loads published questionnaires from backend while preserving local unsaved drafts", async () => {
    const localDraft = useDiscoveryStore.getState().createProject({
      name: "Local Unsaved Draft",
      initialIdea: "I want a photography portfolio website.",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url.includes("/questionnaires/")) {
          return Promise.resolve(
            jsonResponse({
              count: 1,
              next: null,
              previous: null,
              results: [
                {
                  id: "33333333-3333-4333-8333-333333333333",
                  projectId: "44444444-4444-4444-8444-444444444444",
                  title: "Remote Published Store",
                  clientName: "Riya",
                  initialIdea: "I want an e-commerce clothing brand store.",
                  summary: { productType: "E-commerce Website" },
                  questions: [
                    {
                      id: "q-remote-1",
                      section: "Basics",
                      prompt: "Remote question?",
                      helperText: "Helper",
                      type: "text",
                      required: true,
                      category: "deliverable",
                    },
                  ],
                  answers: {},
                  status: "shared",
                  expiresAt: null,
                  revokedAt: null,
                  submittedAt: null,
                  createdAt: "2026-12-29T12:00:00Z",
                  updatedAt: "2026-12-29T12:00:00Z",
                },
              ],
            }),
          );
        }
        return Promise.resolve(jsonResponse({}, 404));
      }),
    );

    await act(async () => {
      root.render(
        <RouterProvider>
          <AuthProvider
            skipInitialFetch
            initialUser={{ id: 1, username: "khyati", email: "khyati@test.dev", profile: null }}
            initialStatus="authenticated"
          >
            <DiscoveryBuilderPage />
          </AuthProvider>
        </RouterProvider>,
      );
    });

    await waitForText("Local Unsaved Draft");
    const titles = useDiscoveryStore.getState().projects.map((p) => p.name);
    expect(titles).toContain(localDraft.name);
    expect(titles).toContain("Remote Published Store");
  });

  it("syncs published question edits via PATCH and surfaces error without corrupting state", async () => {
    const patchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "conflict",
                details: "This questionnaire was updated elsewhere. Sync responses before saving your edits.",
              },
            },
            409,
          ),
        );
      }
      if (url.includes("/questionnaires/")) {
        return Promise.resolve(
          jsonResponse({
            count: 0,
            next: null,
            previous: null,
            results: [],
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", patchMock);

    const project = useDiscoveryStore.getState().createProject({
      name: "Published Bakery",
      initialIdea: "I need a bakery website with menu.",
    });
    useDiscoveryStore.getState().attachBackendPublication(project.id, {
      backendQuestionnaireId: "55555555-5555-4555-8555-555555555555",
      syncedProjectId: "66666666-6666-4666-8666-666666666666",
      publicShareUrl: "http://localhost:5173/respond/live-tok",
      status: "shared",
      updatedAt: "2026-12-29T12:00:00Z",
    });

    const originalFirstId = useDiscoveryStore.getState().projects[0].questions[0].id;

    await act(async () => {
      root.render(
        <RouterProvider>
          <AuthProvider skipInitialFetch>
            <DiscoveryBuilderPage />
          </AuthProvider>
        </RouterProvider>,
      );
    });

    const moveDownBtn = container.querySelector(
      'button[aria-label="Move question 1 down"]',
    ) as HTMLButtonElement;
    await act(async () => {
      moveDownBtn.click();
    });

    await waitForText("updated elsewhere");
    expect(container.textContent).toContain("updated elsewhere");
    // Original order preserved when server PATCH failed.
    expect(useDiscoveryStore.getState().projects[0].questions[0].id).toBe(
      originalFirstId,
    );
  });

  it("shows already-submitted state when reopening a completed questionnaire link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          title: "Done Store",
          clientName: "Priya",
          questions: [
            {
              id: "q1",
              section: "Basics",
              prompt: "Launch timeline?",
              helperText: "Pick one.",
              type: "single_choice",
              options: ["1 month"],
              required: true,
              category: "deadline",
            },
          ],
          answers: {
            q1: {
              questionId: "q1",
              selectedOptions: ["1 month"],
              textValue: "",
              answeredAt: "2026-12-29T12:00:00Z",
            },
          },
          status: "completed",
          expiresAt: null,
          submittedAt: "2026-12-29T12:05:00Z",
          updatedAt: "2026-12-29T12:05:00Z",
        }),
      ),
    );

    await act(async () => {
      root.render(
        <RouterProvider>
          <ClientQuestionnairePage token="done-tok" />
        </RouterProvider>,
      );
    });

    await waitForText("Thank you, Priya!");
    expect(container.textContent).toContain("Update answers");

    const updateBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Update answers"),
    ) as HTMLButtonElement;
    await act(async () => {
      updateBtn.click();
    });
    expect(container.textContent).toContain("Launch timeline?");
  });

  it("shows visible error feedback when clipboard copy fails", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: vi.fn().mockRejectedValue(new Error("Denied")),
      },
      configurable: true,
    });

    useDiscoveryStore.getState().createProject({
      name: "Clipboard Test",
      initialIdea: "I want a landing page.",
    });

    await act(async () => {
      root.render(
        <RouterProvider>
          <AuthProvider skipInitialFetch>
            <DiscoveryBuilderPage />
          </AuthProvider>
        </RouterProvider>,
      );
    });

    const copyBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Copy local preview"),
    ) as HTMLButtonElement;
    await act(async () => {
      copyBtn.click();
    });

    await waitForText("Clipboard access failed.");
    expect(container.textContent).toContain("Clipboard access failed.");
  });
});
