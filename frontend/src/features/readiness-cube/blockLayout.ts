import type { ReadinessState } from "../../shared/contracts";

export const CUBE_AXIS_SIZE = 4;
export const TOTAL_BLOCKS = CUBE_AXIS_SIZE ** 3; // 64

export type BlockState = "resolved" | "unresolved" | "neutral";

export interface CubeBlock {
  index: number;
  x: number;
  y: number;
  z: number;
  state: BlockState;
}

export interface NormalizedBlockCounts {
  resolved: number;
  unresolved: number;
  neutral: number;
}

/**
 * Normalizes upstream ReadinessState.blocks so the visualization always
 * renders exactly 64 voxels without recalculating readiness scores.
 */
export function normalizeCubeCounts(
  readiness: ReadinessState | null | undefined,
): NormalizedBlockCounts {
  const raw = readiness?.blocks;
  if (!raw) {
    return { resolved: 0, unresolved: 0, neutral: TOTAL_BLOCKS };
  }

  const clampInt = (n: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(TOTAL_BLOCKS, Math.round(n))) : 0;

  const resolved = clampInt(raw.resolved);
  const unresolved = Math.min(TOTAL_BLOCKS - resolved, clampInt(raw.unresolved));
  const neutral = Math.max(0, TOTAL_BLOCKS - resolved - unresolved);

  return { resolved, unresolved, neutral };
}

/**
 * Deterministic bottom-up 4x4x4 coordinate layout so resolved blocks anchor
 * the cube base, unresolved blocks stack next, and neutral blocks cap it.
 */
export function buildReadinessCubeBlocks(
  readiness: ReadinessState | null | undefined,
): { blocks: CubeBlock[]; counts: NormalizedBlockCounts } {
  const counts = normalizeCubeCounts(readiness);
  const blocks: CubeBlock[] = [];

  let index = 0;
  for (let y = 0; y < CUBE_AXIS_SIZE; y += 1) {
    for (let z = 0; z < CUBE_AXIS_SIZE; z += 1) {
      for (let x = 0; x < CUBE_AXIS_SIZE; x += 1) {
        let state: BlockState = "neutral";
        if (index < counts.resolved) {
          state = "resolved";
        } else if (index < counts.resolved + counts.unresolved) {
          state = "unresolved";
        }
        blocks.push({ index, x, y, z, state });
        index += 1;
      }
    }
  }

  return { blocks, counts };
}
