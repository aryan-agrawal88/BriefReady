import { afterEach, describe, expect, it, vi } from "vitest";
import {
  submitClarificationAnswer,
  listClarifications,
} from "./clarifications";
import {
  createPrototype,
  createProjectShare,
  revokeProjectShare,
  savePrototypeConfiguration,
} from "./prototypes";
import { listRequirements } from "./requirements";
import { createShare, getSharedProject, revokeShare } from "./sharing";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";
const ISO = "2026-12-29T12:00:00Z";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("shared API clients", () => {
  it("lists requirements with Zod validation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: UUID_1,
              projectId: UUID_2,
              category: "budget",
              statement: "Budget: $1,200",
              status: "confirmed",
              explanation: "Exact quote verified.",
              weight: 1.5,
              evidence: [],
              createdAt: ISO,
              updatedAt: ISO,
            },
          ],
        }),
      ),
    );
    const page = await listRequirements();
    expect(page.results[0].category).toBe("budget");
  });

  it("calls /clarifications/{id}/answers/ (plural) and lists questions", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          count: 0,
          next: null,
          previous: null,
          results: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: UUID_1,
            questionId: UUID_2,
            answer: "June 15",
            sourceLabel: "Clarification answer",
            answeredAt: ISO,
          },
          201,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await listClarifications();
    const answer = await submitClarificationAnswer(UUID_2, {
      answer: "June 15",
      sourceLabel: "Clarification answer",
    });

    expect(fetchMock.mock.calls[1][0]).toBe(
      `/api/clarifications/${UUID_2}/answers/`,
    );
    expect(answer.answer).toBe("June 15");
  });

  it("creates versioned prototype configurations and supports PrototypeLab share helpers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: UUID_1,
            projectId: UUID_2,
            version: 1,
            configuration: { pages: [] },
            createdAt: ISO,
            updatedAt: ISO,
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: UUID_1,
            projectId: UUID_2,
            version: 2,
            configuration: { templateId: "bakery" },
            createdAt: ISO,
            updatedAt: ISO,
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            share: { id: UUID_1 },
            token: "lab-token",
            url: "http://127.0.0.1:8000/api/shared/lab-token/",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ id: UUID_1 }, 200));
    vi.stubGlobal("fetch", fetchMock);

    const created = await createPrototype({
      projectId: UUID_2,
      configuration: { pages: [] },
    });
    expect(created.version).toBe(1);

    const saved = await savePrototypeConfiguration(UUID_2, {
      templateId: "bakery",
    });
    expect(saved.version).toBe(2);

    const shared = await createProjectShare(UUID_2);
    expect(shared.token).toBe("lab-token");

    await revokeProjectShare(UUID_1);
    expect(fetchMock.mock.calls[3][0]).toBe(`/api/shares/${UUID_1}/revoke/`);
  });

  it("handles share creation, revocation, and public read-only fetch", async () => {
    const shareObj = {
      id: UUID_1,
      projectId: UUID_2,
      permission: "read",
      expiresAt: null,
      revokedAt: null,
      createdAt: ISO,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            share: shareObj,
            token: "raw-token-abc",
            url: "http://127.0.0.1:8000/api/shared/raw-token-abc/",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ ...shareObj, revokedAt: ISO }, 200),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          project: {
            id: UUID_2,
            name: "Bakery Site",
            description: "Scope",
            requirements: [
              {
                category: "page",
                statement: "Home page",
                status: "confirmed",
                explanation: "Verified",
              },
            ],
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const created = await createShare({ projectId: UUID_2 });
    expect(created.token).toBe("raw-token-abc");

    const revoked = await revokeShare(UUID_1);
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/shares/${UUID_1}/revoke/`);
    expect(revoked.revokedAt).toBe(ISO);

    const shared = await getSharedProject("raw-token-abc");
    expect(shared.project.name).toBe("Bakery Site");
  });
});
