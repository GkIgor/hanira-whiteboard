import { performance } from "node:perf_hooks";
import {
  buildSpatialIndex,
  createEmptyBoardDocument,
  routeConnector,
} from "../packages/board-engine/src/index.ts";

const ENTITY_COUNT = 1000;
const RUNS = 30;

const entities = {};
const rootEntityIds = [];
for (let index = 0; index < ENTITY_COUNT; index += 1) {
  const id = `node-${index}`;
  rootEntityIds.push(id);
  entities[id] = {
    id,
    type: "shape",
    shape: index % 3 === 0 ? "ellipse" : "rectangle",
    pageId: "page-main",
    parentId: null,
    name: `Node ${index}`,
    transform: {
      x: (index % 50) * 220,
      y: Math.floor(index / 50) * 140,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
    },
    size: { width: 160, height: 80 },
    visible: true,
    locked: false,
  };
}

entities["connector-0"] = {
  id: "connector-0",
  type: "connector",
  pageId: "page-main",
  parentId: null,
  name: "Benchmark connector",
  transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
  size: { width: 0, height: 0 },
  visible: true,
  locked: false,
  from: { kind: "entity", entityId: "node-0", anchor: "right" },
  to: { kind: "entity", entityId: "node-999", anchor: "left" },
  routing: { mode: "orthogonal", waypoints: [] },
};
rootEntityIds.push("connector-0");

const document = createEmptyBoardDocument({
  id: "benchmark",
  title: "Benchmark",
  revision: 1,
  createdAt: "2026-08-05T00:00:00.000Z",
  updatedAt: "2026-08-05T00:00:00.000Z",
  pages: [{ id: "page-main", name: "Benchmark", rootEntityIds }],
  entities,
});

const spatialTimes = [];
const routingTimes = [];

for (let run = 0; run < RUNS; run += 1) {
  const spatialStart = performance.now();
  buildSpatialIndex(document);
  spatialTimes.push(performance.now() - spatialStart);

  const routingStart = performance.now();
  routeConnector(document, entities["connector-0"]);
  routingTimes.push(performance.now() - routingStart);
}

const result = {
  runs: RUNS,
  entities: ENTITY_COUNT,
  spatialIndexMs: summarize(spatialTimes),
  connectorRoutingMs: summarize(routingTimes),
};

console.log(JSON.stringify(result, null, 2));

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: round(sorted[0]),
    median: round(sorted[Math.floor(sorted.length / 2)]),
    p95: round(sorted[Math.floor(sorted.length * 0.95)] ?? sorted.at(-1)),
    max: round(sorted.at(-1)),
  };
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}
