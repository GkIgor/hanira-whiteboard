import test from "node:test";
import assert from "node:assert/strict";

import {
  buildEntityDragPreviewMap,
  createEmptyBoardDocument,
  hasEntityDragMoved,
  startEntityDrag,
  updateEntityDrag,
  type BoardDocument,
  type BoardEntity,
} from "../src/index.ts";

function createSeedDocument(): BoardDocument {
  const api: BoardEntity = {
    id: "api",
    type: "shape",
    shape: "rectangle",
    pageId: "page-main",
    parentId: null,
    name: "API",
    transform: { x: 180, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 180, height: 80 },
    visible: true,
    locked: false,
  };

  return createEmptyBoardDocument({
    id: "board-example",
    title: "Transient drag",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: ["api"],
      },
    ],
    entities: { api },
  });
}

test("entity drag stays transient until movement occurs", () => {
  const document = createSeedDocument();
  const entity = document.entities.api;
  if (!entity || entity.type === "connector") {
    throw new Error("Expected draggable entity");
  }

  const drag = startEntityDrag(document, entity, 7, { x: 180, y: 200 });

  assert.equal(hasEntityDragMoved(drag), false);
  assert.deepEqual(buildEntityDragPreviewMap(drag), {
    api: entity.transform,
  });
});

test("entity drag preview updates transform without mutating origin", () => {
  const document = createSeedDocument();
  const entity = document.entities.api;
  if (!entity || entity.type === "connector") {
    throw new Error("Expected draggable entity");
  }

  const drag = updateEntityDrag(
    startEntityDrag(document, entity, 7, { x: 180, y: 200 }),
    { x: 220, y: 250 },
  );

  assert.equal(hasEntityDragMoved(drag), true);
  assert.deepEqual(drag.originTransform, {
    x: 180,
    y: 200,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  });
  assert.deepEqual(drag.previewTransform, {
    x: 220,
    y: 250,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  });
});
