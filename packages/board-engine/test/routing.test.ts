import test from "node:test";
import assert from "node:assert/strict";

import {
  collectRoutingObstacles,
  createEmptyBoardDocument,
  measureTextBlock,
  routeConnector,
  type BoardDocument,
  type BoardEntity,
} from "../src/index.ts";

function createRoutingDocument(
  connectorRouting: Extract<BoardEntity, { type: "connector" }>["routing"],
): BoardDocument {
  return createEmptyBoardDocument({
    id: "board-routing",
    title: "Routing",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Board",
        rootEntityIds: ["left", "middle", "right", "link"],
      },
    ],
    entities: {
      left: {
        id: "left",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 100, height: 80 },
        visible: true,
        locked: false,
      },
      middle: {
        id: "middle",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 180, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 100, height: 80 },
        visible: true,
        locked: false,
      },
      right: {
        id: "right",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 360, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 100, height: 80 },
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
        from: { kind: "entity", entityId: "left", anchor: "right" },
        to: { kind: "entity", entityId: "right", anchor: "left" },
        routing: connectorRouting,
        label: "Traffic",
      },
    },
  });
}

test("direct connector routing returns a single segment and midpoint label", () => {
  const document = createRoutingDocument({ mode: "direct", waypoints: [] });
  const connector = document.entities.link;
  assert.equal(connector?.type, "connector");
  if (connector?.type !== "connector") {
    return;
  }

  const route = routeConnector(document, connector);

  assert.deepEqual(route.points, [
    { x: 100, y: 40 },
    { x: 360, y: 40 },
  ]);
  assert.equal(route.segments.length, 1);
  assert.deepEqual(route.labelPoint, { x: 230, y: 40 });
});

test("orthogonal routing respects explicit waypoints", () => {
  const document = createRoutingDocument({
    mode: "orthogonal",
    waypoints: [
      { x: 120, y: 140 },
      { x: 340, y: 140 },
    ],
  });
  const connector = document.entities.link;
  assert.equal(connector?.type, "connector");
  if (connector?.type !== "connector") {
    return;
  }

  assert.deepEqual(routeConnector(document, connector).points, [
    { x: 100, y: 40 },
    { x: 120, y: 140 },
    { x: 340, y: 140 },
    { x: 360, y: 40 },
  ]);
});

test("orthogonal routing uses deterministic obstacle fallback without A star", () => {
  const document = createRoutingDocument({ mode: "orthogonal", waypoints: [] });
  const connector = document.entities.link;
  assert.equal(connector?.type, "connector");
  if (connector?.type !== "connector") {
    return;
  }

  const route = routeConnector(document, connector);

  assert.deepEqual(route.points, [
    { x: 100, y: 40 },
    { x: 100, y: -32 },
    { x: 360, y: -32 },
    { x: 360, y: 40 },
  ]);
});

test("routing obstacles exclude connector endpoints", () => {
  const document = createRoutingDocument({ mode: "orthogonal", waypoints: [] });
  const connector = document.entities.link;
  assert.equal(connector?.type, "connector");
  if (connector?.type !== "connector") {
    return;
  }

  assert.deepEqual(
    collectRoutingObstacles(document, connector).map(
      (obstacle) => obstacle.entityId,
    ),
    ["middle"],
  );
});

test("text measurement is deterministic without canvas APIs", () => {
  assert.deepEqual(measureTextBlock("abcdef", { fontSize: 10, maxWidth: 20 }), {
    width: 17,
    height: 27,
    lineCount: 2,
  });
});
