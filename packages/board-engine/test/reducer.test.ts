import test from "node:test";
import assert from "node:assert/strict";

import {
  applyBoardCommandBatch,
  commitBoardCommandBatch,
  createCommandHistoryState,
  createEmptyBoardDocument,
  getWorldFrame,
  proposeContainerLayout,
  redoLastBatch,
  undoLastBatch,
  validateBoardDocument,
  type BoardCommandBatch,
  type BoardDocument,
  type BoardEntity,
} from "../src/index.ts";

function createSeedDocument(): BoardDocument {
  const production: BoardEntity = {
    id: "production",
    type: "container",
    pageId: "page-main",
    parentId: null,
    name: "Production",
    transform: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 600, height: 360 },
    visible: true,
    locked: false,
    childIds: ["api"],
    layout: {
      mode: "horizontal",
      gap: 48,
      alignment: "center",
      padding: { top: 64, right: 32, bottom: 32, left: 32 },
    },
    collapsed: false,
  };

  const api: BoardEntity = {
    id: "api",
    type: "shape",
    shape: "rectangle",
    pageId: "page-main",
    parentId: "production",
    name: "API",
    transform: { x: 32, y: 120, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 180, height: 80 },
    visible: true,
    locked: false,
  };

  return createEmptyBoardDocument({
    id: "board-example",
    title: "Minimal Architecture",
    revision: 1,
    createdAt: "2026-08-04T12:00:00.000Z",
    updatedAt: "2026-08-04T12:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: ["production"],
        background: {
          type: "solid",
          color: "#0f172a",
        },
      },
    ],
    entities: {
      production,
      api,
    },
  });
}

test("applyBoardCommandBatch creates, reparents, and keeps document valid", () => {
  const document = createSeedDocument();
  const batch: BoardCommandBatch = {
    protocolVersion: 1,
    id: "batch-redis",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    commands: [
      {
        id: "create-redis",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "redis",
              type: "shape",
              shape: "rectangle",
              pageId: "page-main",
              parentId: "production",
              name: "Redis",
              transform: { x: 300, y: 120, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 180, height: 80 },
              visible: true,
              locked: false,
            },
          ],
        },
        preconditions: {
          entityExists: new Set(["production"]),
          entityDoesNotExist: new Set(["redis"]),
          entityType: {
            production: "container",
          },
        },
        metadata: {
          source: "ai",
          timestamp: "2026-08-05T10:00:00.000Z",
        },
      },
      {
        id: "move-api",
        type: "entity.move",
        payload: {
          entityId: "api",
          transform: { x: 48, y: 140, rotation: 0, scaleX: 1, scaleY: 1 },
        },
      },
    ],
  };

  const result = applyBoardCommandBatch(document, batch);

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.equal(result.document.revision, 2);
  assert.equal(result.document.updatedAt, "2026-08-05T10:00:00.000Z");
  assert.deepEqual(result.document.pages[0]?.rootEntityIds, ["production"]);
  assert.deepEqual(result.document.entities.production?.type, "container");
  assert.deepEqual(
    result.document.entities.production?.type === "container"
      ? result.document.entities.production.childIds
      : [],
    ["api", "redis"],
  );
  assert.deepEqual(result.changeSet.createdEntityIds, ["redis"]);
  assert.deepEqual(validateBoardDocument(result.document), []);
});

test("asset snapshot upsert plus entity create is undoable as one batch", () => {
  const document = createEmptyBoardDocument({
    id: "board-assets",
    title: "Assets",
    revision: 1,
    createdAt: "2026-08-04T12:00:00.000Z",
    updatedAt: "2026-08-04T12:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: [],
      },
    ],
  });
  const snapshotHash =
    "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const batch: BoardCommandBatch = {
    protocolVersion: 1,
    id: "batch-insert-asset",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    commands: [
      {
        id: "snapshot-server",
        type: "asset.upsert-snapshot",
        payload: {
          snapshot: {
            snapshotHash,
            mediaType: "image/svg+xml",
            byteLength: 120,
            source: {
              packId: "dev.hanira.example",
              assetId: "infrastructure/server",
              packVersion: "0.1.0",
            },
            provenance: {
              compiledHash: snapshotHash,
            },
          },
        },
      },
      {
        id: "create-server",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "server",
              type: "asset",
              pageId: "page-main",
              parentId: null,
              name: "Server",
              transform: { x: 10, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 96, height: 96 },
              visible: true,
              locked: false,
              asset: {
                snapshotHash,
                source: {
                  packId: "dev.hanira.example",
                  assetId: "infrastructure/server",
                  packVersion: "0.1.0",
                },
              },
            },
          ],
        },
      },
    ],
  };

  const commitResult = commitBoardCommandBatch(
    createCommandHistoryState(document),
    batch,
  );

  assert.equal(commitResult.ok, true);
  if (!commitResult.ok) {
    return;
  }
  assert.equal(
    commitResult.history.document.assets[snapshotHash]?.mediaType,
    "image/svg+xml",
  );
  assert.equal(commitResult.history.document.entities.server?.type, "asset");
  assert.deepEqual(validateBoardDocument(commitResult.history.document), []);

  const undoResult = undoLastBatch(commitResult.history);
  assert.equal(undoResult.ok, true);
  if (!undoResult.ok) {
    return;
  }
  assert.equal(undoResult.history.document.assets[snapshotHash], undefined);
  assert.equal(undoResult.history.document.entities.server, undefined);
});

test("DSL projected structural batch applies through the reducer", () => {
  const document = createEmptyBoardDocument({
    id: "board-dsl",
    title: "DSL",
    revision: 1,
    createdAt: "2026-08-04T12:00:00.000Z",
    updatedAt: "2026-08-04T12:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: [],
      },
    ],
  });
  const batch: BoardCommandBatch = {
    protocolVersion: 1,
    id: "dsl-batch-2",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    metadata: {
      source: "dsl",
      description: "DSL projection with 2 entities",
    },
    commands: [
      {
        id: "dsl-create-production",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "production",
              type: "container",
              pageId: "page-main",
              parentId: null,
              name: "Production",
              transform: { x: 120, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 600, height: 320 },
              visible: true,
              locked: false,
              childIds: [],
              layout: {
                mode: "horizontal",
                gap: 48,
                alignment: "center",
                padding: { top: 64, right: 32, bottom: 32, left: 32 },
              },
              collapsed: false,
            },
          ],
        },
      },
      {
        id: "dsl-create-api",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "api",
              type: "shape",
              shape: "rectangle",
              pageId: "page-main",
              parentId: "production",
              name: "API",
              transform: { x: 180, y: 120, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 180, height: 80 },
              visible: true,
              locked: false,
            },
          ],
        },
      },
      {
        id: "dsl-create-postgres",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "postgres",
              type: "shape",
              shape: "ellipse",
              pageId: "page-main",
              parentId: "production",
              name: "PostgreSQL",
              transform: { x: 400, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 180, height: 80 },
              visible: true,
              locked: false,
            },
          ],
        },
      },
      {
        id: "dsl-create-api-to-postgres",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "api-to-postgres",
              type: "connector",
              pageId: "page-main",
              parentId: null,
              name: "SQL",
              transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 0, height: 0 },
              visible: true,
              locked: false,
              from: { kind: "entity", entityId: "api", anchor: "right" },
              to: { kind: "entity", entityId: "postgres", anchor: "left" },
              routing: { mode: "orthogonal", waypoints: [] },
              label: "SQL",
            },
          ],
        },
      },
    ],
  };

  const result = applyBoardCommandBatch(document, batch);

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }
  assert.deepEqual(validateBoardDocument(result.document), []);
  assert.equal(result.document.entities["api-to-postgres"]?.type, "connector");
});

test("undo and redo restore the exact document shape", () => {
  const document = createSeedDocument();
  const batch: BoardCommandBatch = {
    protocolVersion: 1,
    id: "batch-text",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    commands: [
      {
        id: "create-text",
        type: "entity.create",
        payload: {
          entities: [
            {
              id: "note",
              type: "text",
              pageId: "page-main",
              parentId: null,
              name: "Note",
              transform: { x: 24, y: 24, rotation: 0, scaleX: 1, scaleY: 1 },
              size: { width: 160, height: 48 },
              visible: true,
              locked: false,
              text: "Hello",
            },
          ],
        },
      },
    ],
  };

  const committed = createCommandHistoryState(document);
  const commitResult = commitBoardCommandBatch(committed, batch);
  assert.equal(commitResult.ok, true);
  if (!commitResult.ok) {
    return;
  }

  const undoResult = undoLastBatch(commitResult.history);
  assert.equal(undoResult.ok, true);
  if (!undoResult.ok) {
    return;
  }
  assert.equal(undoResult.history.document.revision, 3);
  assert.equal(undoResult.history.document.updatedAt, document.updatedAt);
  assert.deepEqual(undoResult.history.document.pages, document.pages);
  assert.deepEqual(undoResult.history.document.entities, document.entities);
  assert.deepEqual(undoResult.history.document.assets, document.assets);

  const redoResult = redoLastBatch(undoResult.history);
  assert.equal(redoResult.ok, true);
  if (!redoResult.ok) {
    return;
  }

  assert.ok("note" in redoResult.history.document.entities);
  assert.deepEqual(validateBoardDocument(redoResult.history.document), []);
});

test("validation catches root and parent inconsistencies", () => {
  const document = createSeedDocument();
  const invalidDocument: BoardDocument = {
    ...document,
    pages: [
      {
        ...document.pages[0]!,
        rootEntityIds: ["api"],
      },
    ],
  };

  const issues = validateBoardDocument(invalidDocument);

  assert.ok(issues.some((issue) => issue.code === "entity.root-occurrence"));
  assert.ok(issues.some((issue) => issue.code === "entity.non-root-listed"));
});

test("validation rejects parent childId mismatch and cycles", () => {
  const document = createSeedDocument();
  const parentMismatch: BoardDocument = {
    ...document,
    entities: {
      ...document.entities,
      api: {
        ...document.entities.api!,
        parentId: "production",
      },
      production: {
        ...document.entities.production!,
        type: "container",
        childIds: [],
      },
    },
  };

  assert.ok(
    validateBoardDocument(parentMismatch).some(
      (issue) => issue.code === "entity.parent-child-mismatch",
    ),
  );

  const cycleDocument: BoardDocument = {
    ...document,
    pages: [
      {
        ...document.pages[0]!,
        rootEntityIds: [],
      },
    ],
    entities: {
      ...document.entities,
      production: {
        ...document.entities.production!,
        type: "container",
        parentId: "api",
        childIds: ["api"],
      },
      api: {
        ...document.entities.api!,
        type: "container",
        parentId: "production",
        childIds: ["production"],
        layout: { mode: "free" },
        collapsed: false,
      },
    },
  };

  assert.ok(
    validateBoardDocument(cycleDocument).some(
      (issue) => issue.code === "entity.cycle",
    ),
  );
});

test("entity.reparent preserves world position when moved into a free container", () => {
  const document = createEmptyBoardDocument({
    id: "board-reparent",
    title: "Reparent",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Board",
        rootEntityIds: ["target", "free-container"],
      },
    ],
    entities: {
      target: {
        id: "target",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: null,
        transform: { x: 320, y: 240, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 40 },
        visible: true,
        locked: false,
      },
      "free-container": {
        id: "free-container",
        type: "container",
        pageId: "page-main",
        parentId: null,
        transform: { x: 100, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 420, height: 260 },
        visible: true,
        locked: false,
        childIds: [],
        layout: { mode: "free" },
        collapsed: false,
      },
    },
  });

  const result = applyBoardCommandBatch(document, {
    protocolVersion: 1,
    id: "batch-reparent",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    commands: [
      {
        id: "reparent-target",
        type: "entity.reparent",
        payload: {
          entityId: "target",
          pageId: "page-main",
          parentId: "free-container",
          index: 0,
        },
      },
    ],
  });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.deepEqual(
    getWorldFrame(result.document, result.document.entities.target!),
    {
      x: 320,
      y: 240,
      width: 80,
      height: 40,
    },
  );
  assert.deepEqual(result.document.entities.target?.transform, {
    x: 220,
    y: 160,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  });
  assert.deepEqual(validateBoardDocument(result.document), []);
});

test("entity.reparent undo restores hierarchy and world position", () => {
  const document = createSeedDocument();
  const history = createCommandHistoryState(document);
  const commitResult = commitBoardCommandBatch(history, {
    protocolVersion: 1,
    id: "batch-reparent-root",
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: false,
    commands: [
      {
        id: "reparent-api-root",
        type: "entity.reparent",
        payload: {
          entityId: "api",
          pageId: "page-main",
          parentId: null,
          index: 1,
        },
      },
    ],
  });
  assert.equal(commitResult.ok, true);
  if (!commitResult.ok) {
    return;
  }
  assert.equal(commitResult.history.document.entities.api?.parentId, null);
  assert.deepEqual(
    getWorldFrame(
      commitResult.history.document,
      commitResult.history.document.entities.api!,
    ),
    {
      x: 132,
      y: 220,
      width: 180,
      height: 80,
    },
  );

  const undoResult = undoLastBatch(commitResult.history);
  assert.equal(undoResult.ok, true);
  if (!undoResult.ok) {
    return;
  }
  assert.equal(
    undoResult.history.document.entities.api?.parentId,
    "production",
  );
  assert.deepEqual(
    getWorldFrame(
      undoResult.history.document,
      undoResult.history.document.entities.api!,
    ),
    {
      x: 132,
      y: 220,
      width: 180,
      height: 80,
    },
  );
  assert.deepEqual(validateBoardDocument(undoResult.history.document), []);
});

test("container commands update layout, collapse and size with inverse support", () => {
  const document = createSeedDocument();
  const commitResult = commitBoardCommandBatch(
    createCommandHistoryState(document),
    {
      protocolVersion: 1,
      id: "batch-container-state",
      documentId: document.id,
      baseRevision: document.revision,
      dryRun: false,
      commands: [
        {
          id: "set-layout",
          type: "container.set-layout",
          payload: {
            containerId: "production",
            layout: {
              mode: "vertical",
              gap: 12,
              padding: { top: 16, right: 16, bottom: 16, left: 16 },
            },
          },
        },
        {
          id: "collapse",
          type: "container.set-collapsed",
          payload: {
            containerId: "production",
            collapsed: true,
          },
        },
        {
          id: "resize",
          type: "container.resize",
          payload: {
            containerId: "production",
            size: { width: 500, height: 280 },
          },
        },
      ],
    },
  );

  assert.equal(commitResult.ok, true);
  if (!commitResult.ok) {
    return;
  }
  const production = commitResult.history.document.entities.production;
  assert.equal(production?.type, "container");
  if (production?.type !== "container") {
    return;
  }
  assert.equal(production.layout.mode, "vertical");
  assert.equal(production.collapsed, true);
  assert.deepEqual(production.size, { width: 500, height: 280 });

  const undoResult = undoLastBatch(commitResult.history);
  assert.equal(undoResult.ok, true);
  if (!undoResult.ok) {
    return;
  }
  assert.deepEqual(
    undoResult.history.document.entities.production,
    document.entities.production,
  );
});

test("container.apply-layout deterministically moves children by layout mode", () => {
  const document = createEmptyBoardDocument({
    id: "board-layout",
    title: "Layout",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [{ id: "page-main", name: "Board", rootEntityIds: ["group"] }],
    entities: {
      group: {
        id: "group",
        type: "container",
        pageId: "page-main",
        parentId: null,
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 480, height: 320 },
        visible: true,
        locked: false,
        childIds: ["a", "b", "c"],
        layout: {
          mode: "grid",
          gap: 10,
          padding: { top: 20, right: 20, bottom: 20, left: 20 },
        },
        collapsed: false,
      },
      a: {
        id: "a",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: "group",
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 100, height: 40 },
        visible: true,
        locked: false,
      },
      b: {
        id: "b",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: "group",
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 80, height: 60 },
        visible: true,
        locked: false,
      },
      c: {
        id: "c",
        type: "shape",
        shape: "rectangle",
        pageId: "page-main",
        parentId: "group",
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 60, height: 50 },
        visible: true,
        locked: false,
      },
    },
  });

  assert.deepEqual(proposeContainerLayout(document, "group"), {
    a: { x: 20, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
    b: { x: 130, y: 20, rotation: 0, scaleX: 1, scaleY: 1 },
    c: { x: 20, y: 90, rotation: 0, scaleX: 1, scaleY: 1 },
  });

  const commitResult = commitBoardCommandBatch(
    createCommandHistoryState(document),
    {
      protocolVersion: 1,
      id: "batch-apply-layout",
      documentId: document.id,
      baseRevision: document.revision,
      dryRun: false,
      commands: [
        {
          id: "apply-layout",
          type: "container.apply-layout",
          payload: {
            containerId: "group",
          },
        },
      ],
    },
  );

  assert.equal(commitResult.ok, true);
  if (!commitResult.ok) {
    return;
  }
  assert.deepEqual(commitResult.history.document.entities.b?.transform, {
    x: 130,
    y: 20,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  });

  const undoResult = undoLastBatch(commitResult.history);
  assert.equal(undoResult.ok, true);
  if (!undoResult.ok) {
    return;
  }
  assert.deepEqual(undoResult.history.document.entities.b?.transform, {
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  });
});
