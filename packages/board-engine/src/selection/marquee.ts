import type { Point } from "../document/types.ts";
import type { Bounds, SpatialIndex } from "../spatial/spatial-index.ts";
import type { SelectionModifier } from "./model.ts";

export interface MarqueeSelectionState {
  readonly mode: "marquee-selecting";
  readonly pointerId: number;
  readonly startWorldPoint: Point;
  readonly currentWorldPoint: Point;
  readonly baseSelectedIds: readonly string[];
  readonly modifier: SelectionModifier;
}

export function startMarqueeSelection(
  pointerId: number,
  startWorldPoint: Point,
  baseSelectedIds: readonly string[] = [],
  modifier: SelectionModifier = "replace",
): MarqueeSelectionState {
  return {
    mode: "marquee-selecting",
    pointerId,
    startWorldPoint,
    currentWorldPoint: startWorldPoint,
    baseSelectedIds,
    modifier,
  };
}

export function updateMarqueeSelection(
  marquee: MarqueeSelectionState,
  currentWorldPoint: Point,
): MarqueeSelectionState {
  return {
    ...marquee,
    currentWorldPoint,
  };
}

export function marqueeBounds(marquee: MarqueeSelectionState): Bounds {
  return {
    minX: Math.min(marquee.startWorldPoint.x, marquee.currentWorldPoint.x),
    minY: Math.min(marquee.startWorldPoint.y, marquee.currentWorldPoint.y),
    maxX: Math.max(marquee.startWorldPoint.x, marquee.currentWorldPoint.x),
    maxY: Math.max(marquee.startWorldPoint.y, marquee.currentWorldPoint.y),
  };
}

export function hasMarqueeArea(marquee: MarqueeSelectionState): boolean {
  const bounds = marqueeBounds(marquee);
  return bounds.maxX > bounds.minX || bounds.maxY > bounds.minY;
}

export function selectEntityIdsInMarquee(
  spatialIndex: SpatialIndex,
  pageId: string | undefined,
  marquee: MarqueeSelectionState,
): readonly string[] {
  const bounds = marqueeBounds(marquee);
  return spatialIndex
    .query({
      pageId,
      bounds,
    })
    .filter((entry) => entry.entityType !== "connector")
    .map((entry) => entry.entityId);
}
