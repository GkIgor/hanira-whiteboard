import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSpatialIndex,
  createEmptyBoardDocument,
  hasMarqueeArea,
  marqueeBounds,
  selectEntityIdsInMarquee,
  startMarqueeSelection,
  updateMarqueeSelection,
  type BoardDocument,
  type BoardEntity,
} from "../src/index.ts";

function createSeedDocument(): BoardDocument {
  const entities: Record<string, BoardEntity> = {
    api: {
      id: "api",
      type: "shape",
      shape: "rectangle",
      pageId: "page-main",
      parentId: null,
      name: "API",
      transform: { x: 40, y: 40, rotation: 0, scaleX: 1, scaleY: 1 },
      size: { width: 120, height: 80 },
      visible: true,
      locked: false,
    },
    db: {
      id: "db",
      type: "shape",
      shape: "ellipse",
      pageId: "page-main",
      parentId: null,
      name: "DB",
      transform: { x: 220, y: 60, rotation: 0, scaleX: 1, scaleY: 1 },
      size: { width: 120, height: 80 },
      visible: true,
      locked: false,
    },
  };

  return createEmptyBoardDocument({
    id: "board-marquee",
    title: "Marquee",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [{ id: "page-main", name: "Board", rootEntityIds: ["api", "db"] }],
    entities,
  });
}

test("marquee bounds normalize drag direction", () => {
  const marquee = updateMarqueeSelection(
    startMarqueeSelection(1, { x: 200, y: 160 }),
    { x: 80, y: 20 },
  );

  assert.deepEqual(marqueeBounds(marquee), {
    minX: 80,
    minY: 20,
    maxX: 200,
    maxY: 160,
  });
  assert.equal(hasMarqueeArea(marquee), true);
});

test("marquee selection resolves matching entities through spatial index", () => {
  const document = createSeedDocument();
  const spatialIndex = buildSpatialIndex(document);
  const marquee = updateMarqueeSelection(
    startMarqueeSelection(1, { x: 20, y: 20 }),
    { x: 180, y: 140 },
  );

  assert.deepEqual(
    selectEntityIdsInMarquee(spatialIndex, "page-main", marquee),
    ["api"],
  );
});
