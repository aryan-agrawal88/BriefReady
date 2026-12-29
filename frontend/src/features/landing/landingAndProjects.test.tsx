import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouterProvider } from "../auth";
import { LandingPage } from "./LandingPage";
import { ProjectsPage } from "../projects";
import { SharedProjectPage } from "../sharing";
import { PreviewStudioPage } from "../workspace";
import { useClarificationStore } from "../clarifications/state/clarificationStore";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function withProviders(node: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>
      <RouterProvider>{node}</RouterProvider>
    </QueryClientProvider>
  );
}

describe("LandingPage & PreviewPlaceholderPage", () => {
  it("renders product philosophy, sample cube preview, and guest CTA", async () => {
    await act(async () => {
      root.render(withProviders(<LandingPage />));
    });
    expect(container.textContent).toContain(
      "Turn client ideas into clear requirements",
    );
    expect(container.textContent).toContain("Start your own project");
    expect(container.textContent).toContain("Explore a sample project");
    expect(container.textContent).toContain("SAMPLE");
  });

  it("renders empty state and live PrototypeLab on PreviewStudioPage", async () => {
    useClarificationStore.getState().reset();
    await act(async () => {
      root.render(withProviders(<PreviewStudioPage />));
    });
    expect(container.textContent).toContain(
      "No analyzed requirements in this session yet",
    );

    const sourceText = "I need a bakery website with a home page and menu.";
    useWorkspaceStore.getState().setSourceText(sourceText);
    useClarificationStore.getState().setRequirements([
      {
        id: "req-home",
        category: "page",
        statement: "Page: home page",
        status: "confirmed",
        explanation: "Verified exact quote.",
        weight: 1,
        evidence: [
          {
            id: "ev-home",
            sourceType: "client_message",
            sourceId: "src-1",
            sourceLabel: "Original client message",
            quotation: "home page",
            range: { start: 31, end: 40 },
            recordedAt: "2026-12-29T12:00:00Z",
          },
        ],
      },
    ]);

    await act(async () => {
      root.render(withProviders(<PreviewStudioPage />));
    });
    await waitForText("Generate preview", 3000);

    expect(container.textContent).toContain("Generate preview");
    expect(container.textContent).toContain("Homepage");
    useClarificationStore.getState().reset();
  });
});

describe("ProjectsPage", () => {
  it("enforces explicit cloudSyncConsent before calling POST /api/projects/", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/projects/") && (!init?.method || init.method === "GET")) {
        return Promise.resolve(
          jsonResponse({ count: 0, next: null, previous: null, results: [] }),
        );
      }
      return Promise.resolve(
        jsonResponse(
          {
            id: "11111111-1111-4111-8111-111111111111",
            name: "Bakery Site",
            description: "",
            version: 1,
            source: null,
            createdAt: "2026-12-29T12:00:00Z",
            updatedAt: "2026-12-29T12:00:00Z",
          },
          201,
        ),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(withProviders(<ProjectsPage />));
      await Promise.resolve();
    });

    await act(async () => {
      setInputValue(
        container.querySelector("#project-name") as HTMLInputElement,
        "Bakery Site",
      );
    });
    await act(async () => {
      (container.querySelector("form") as HTMLFormElement).dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain(
      "Explicit consent is required before saving this project",
    );
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "POST"),
    ).toBe(false);

    await act(async () => {
      (container.querySelector("#project-sync-consent") as HTMLInputElement).click();
    });
    await act(async () => {
      (container.querySelector("form") as HTMLFormElement).dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "POST"),
    ).toBe(true);
  });
});

async function waitForText(target: string, timeoutMs = 1500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (container.textContent?.includes(target)) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });
  }
}

describe("SharedProjectPage", () => {
  it("renders read-only snapshot for a valid share token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          project: {
            id: "22222222-2222-4222-8222-222222222222",
            name: "Shared Bakery Brief",
            description: "Read-only client scope",
            requirements: [
              {
                category: "deadline",
                statement: "Deadline: June 15",
                status: "confirmed",
                explanation: "Verified from client email.",
              },
            ],
          },
        }),
      ),
    );

    await act(async () => {
      root.render(withProviders(<SharedProjectPage token="valid-token" />));
    });
    await waitForText("Shared Bakery Brief");

    expect(container.textContent).toContain("Shared Bakery Brief");
    expect(container.textContent).toContain("Deadline: June 15");
  });

  it("handles invalid or revoked tokens cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: { code: "share_not_found", details: "Not found" } },
          404,
        ),
      ),
    );

    await act(async () => {
      root.render(withProviders(<SharedProjectPage token="bad-token" />));
    });
    await waitForText("Share link unavailable");

    expect(container.textContent).toContain("Share link unavailable");
  });
});
