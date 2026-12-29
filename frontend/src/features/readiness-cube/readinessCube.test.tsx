import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { RouterProvider } from "../auth";
import {
  buildReadinessCubeBlocks,
  normalizeCubeCounts,
  ReadinessCube,
  ReadinessPage,
  TOTAL_BLOCKS,
} from "./index";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useWorkspaceStore.getState().setReadiness(null);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("64-block Readiness Cube layout", () => {
  it("defaults to 64 neutral blocks when readiness is null", () => {
    const { blocks, counts } = buildReadinessCubeBlocks(null);
    expect(blocks).toHaveLength(TOTAL_BLOCKS);
    expect(counts).toEqual({ resolved: 0, unresolved: 0, neutral: 64 });
    expect(blocks.every((block) => block.state === "neutral")).toBe(true);
  });

  it("maps resolved, unresolved, and neutral counts deterministically", () => {
    const { blocks, counts } = buildReadinessCubeBlocks({
      score: 50,
      status: "not_ready",
      confirmedCount: 3,
      unclearCount: 2,
      missingCount: 1,
      calculatedAt: "2026-12-29T00:00:00Z",
      blocks: { resolved: 32, unresolved: 20, neutral: 12 },
    });
    expect(counts).toEqual({ resolved: 32, unresolved: 20, neutral: 12 });
    expect(blocks.filter((b) => b.state === "resolved")).toHaveLength(32);
    expect(blocks.filter((b) => b.state === "unresolved")).toHaveLength(20);
    expect(blocks.filter((b) => b.state === "neutral")).toHaveLength(12);
    expect(blocks[0].y).toBe(0);
    expect(blocks[63].y).toBe(3);
  });

  it("clamps overflow counts to 64 total voxels", () => {
    expect(
      normalizeCubeCounts({
        score: 100,
        status: "ready",
        confirmedCount: 10,
        unclearCount: 0,
        missingCount: 0,
        calculatedAt: "2026-12-29T00:00:00Z",
        blocks: { resolved: 80, unresolved: 20, neutral: 10 },
      }),
    ).toEqual({ resolved: 64, unresolved: 0, neutral: 0 });
  });
});

describe("ReadinessCube & ReadinessPage", () => {
  it("renders accessible non-WebGL fallback and legend", async () => {
    await act(async () => {
      root.render(
        <ReadinessCube
          readiness={{
            score: 75,
            status: "needs_clarification",
            confirmedCount: 6,
            unclearCount: 2,
            missingCount: 0,
            calculatedAt: "2026-12-29T00:00:00Z",
            blocks: { resolved: 48, unresolved: 16, neutral: 0 },
          }}
        />,
      );
    });

    const stage = container.querySelector('[role="img"]');
    expect(stage?.getAttribute("aria-label")).toContain("48 resolved");
    expect(stage?.getAttribute("aria-label")).toContain("16 unresolved");
    expect(container.querySelectorAll(".br-cube-fallback__cell")).toHaveLength(64);
  });

  it("renders empty state and populated score on ReadinessPage", async () => {
    await act(async () => {
      root.render(
        <RouterProvider>
          <ReadinessPage />
        </RouterProvider>,
      );
    });
    expect(container.textContent).toContain("No readiness snapshot yet");

    await act(async () => {
      useWorkspaceStore.getState().setReadiness({
        score: 88,
        status: "ready",
        confirmedCount: 7,
        unclearCount: 0,
        missingCount: 0,
        calculatedAt: "2026-12-29T12:00:00Z",
        blocks: { resolved: 56, unresolved: 0, neutral: 8 },
      });
    });
    expect(container.textContent).toContain("88%");
    expect(container.textContent).toContain("Ready to build");
  });
});
