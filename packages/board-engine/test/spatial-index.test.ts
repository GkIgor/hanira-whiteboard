import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSpatialIndex,
  createEmptyBoardDocument,
  hitTestDocument,
  type BoardDocument,
  type BoardEntity,
} from "../src/index.ts";

function createSeedDocument(): BoardDocument {
  const entities: Record<string, BoardEntity> = {};
  const rootEntityIds: string[] = [];

  for (let index = 0; index < 64; index += 1) {
    const id = `shape-${index}`;
    entities[id] = {
      id,
      type: "shape",
      shape: "rectangle",
      pageId: "page-main",
      parentId: null,
      name: id,
      transform: {
        x: (index % 8) * 140,
        y: Math.floor(index / 8) * 110,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      size: {
        width: 100,
        height: 64,
      },
      visible: true,
      locked: false,
    };
    rootEntityIds.push(id);
  }

  return createEmptyBoardDocument({
    id: "board-spatial",
    title: "Spatial index",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Board",
        rootEntityIds,
      },
    ],
    entities,
  });
}

test("spatial index returns localized candidates instead of the full document", () => {
  const document = createSeedDocument();
  const spatialIndex = buildSpatialIndex(document);

  const candidates = spatialIndex.query({
    pageId: "page-main",
    bounds: {
      minX: 0,
      minY: 0,
      maxX: 180,
      maxY: 180,
    },
  });

  assert.ok(candidates.length > 0);
  assert.ok(candidates.length < Object.keys(document.entities).length);
  assert.ok(candidates.every((entry) => entry.entityId.startsWith("shape-")));
});

test("hit-test uses spatial index candidates and still resolves topmost entity", () => {
  const document = createSeedDocument();
  const spatialIndex = buildSpatialIndex(document);

  const hit = hitTestDocument(
    document,
    { x: 50, y: 32 },
    { x: 0, y: 0, zoom: 1 },
    spatialIndex,
  );

  assert.equal(hit?.id, "shape-0");
});

test("spatial index and hit-test use world bounds for nested children", () => {
  const document = createEmptyBoardDocument({
    id: "board-nested",
    title: "Nested",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [{ id: "page-main", name: "Board", rootEntityIds: ["container"] }],
    entities: {
      container: {
        id: "container",
        type: "container",
        pageId: "page-main",
        parentId: null,
        transform: { x: 100, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 300, height: 200 },
        visible: true,
        locked: false,
        childIds: ["child"],
        layout: { mode: "free" },
        collapsed: false,
      },
      child: {
        id: "child",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: "container",
        transform: { x: 40, y: 30, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 40 },
        visible: true,
        locked: false,
      },
    },
  });
  const spatialIndex = buildSpatialIndex(document);

  const hit = hitTestDocument(
    document,
    { x: 150, y: 120 },
    { x: 0, y: 0, zoom: 1 },
    spatialIndex,
  );

  assert.equal(hit?.id, "child");
});

test("collapsed containers hide descendants from hit-test", () => {
  const document = createEmptyBoardDocument({
    id: "board-collapsed",
    title: "Collapsed",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [{ id: "page-main", name: "Board", rootEntityIds: ["container"] }],
    entities: {
      container: {
        id: "container",
        type: "container",
        pageId: "page-main",
        parentId: null,
        transform: { x: 100, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 300, height: 200 },
        visible: true,
        locked: false,
        childIds: ["child"],
        layout: { mode: "free" },
        collapsed: true,
      },
      child: {
        id: "child",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: "container",
        transform: { x: 40, y: 30, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 40 },
        visible: true,
        locked: false,
      },
    },
  });
  const spatialIndex = buildSpatialIndex(document);

  const hit = hitTestDocument(
    document,
    { x: 150, y: 120 },
    { x: 0, y: 0, zoom: 1 },
    spatialIndex,
  );

  assert.equal(hit?.id, "container");
});

test("hit-test resolves connector segments with explicit waypoints", () => {
  const document = createEmptyBoardDocument({
    id: "board-waypoint-hit",
    title: "Waypoint hit",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      { id: "page-main", name: "Board", rootEntityIds: ["a", "b", "link"] },
    ],
    entities: {
      a: {
        id: "a",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 40 },
        visible: true,
        locked: false,
      },
      b: {
        id: "b",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 240, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 40 },
        visible: true,
        locked: false,
      },
      link: {
        id: "link",
        type: "connector",
        pageId: "page-main",
        parentId: null,
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 0, height: 0 },
        visible: true,
        locked: false,
        from: { kind: "entity", entityId: "a", anchor: "right" },
        to: { kind: "entity", entityId: "b", anchor: "left" },
        routing: {
          mode: "orthogonal",
          waypoints: [
            { x: 80, y: 120 },
            { x: 240, y: 120 },
          ],
        },
      },
    },
  });
  const spatialIndex = buildSpatialIndex(document);

  const hit = hitTestDocument(
    document,
    { x: 160, y: 120 },
    { x: 0, y: 0, zoom: 1 },
    spatialIndex,
  );

  assert.equal(hit?.id, "link");
});
