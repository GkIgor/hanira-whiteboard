import test from "node:test";
import assert from "node:assert/strict";

import {
  createCanvasBoardFacade,
  createEmptyBoardDocument,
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
    transform: { x: 120, y: 80, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 580, height: 320 },
    visible: true,
    locked: false,
    childIds: ["api", "postgres"],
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
    transform: { x: 180, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 180, height: 80 },
    visible: true,
    locked: false,
  };

  const postgres: BoardEntity = {
    id: "postgres",
    type: "shape",
    shape: "ellipse",
    pageId: "page-main",
    parentId: "production",
    name: "PostgreSQL",
    transform: { x: 430, y: 200, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 180, height: 80 },
    visible: true,
    locked: false,
  };

  const connector: BoardEntity = {
    id: "api-to-db",
    type: "connector",
    pageId: "page-main",
    parentId: null,
    name: "API to DB",
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    size: { width: 0, height: 0 },
    visible: true,
    locked: false,
    from: {
      kind: "entity",
      entityId: "api",
      anchor: "right",
    },
    to: {
      kind: "entity",
      entityId: "postgres",
      anchor: "left",
    },
    routing: {
      mode: "direct",
      waypoints: [],
    },
    label: "Query flow",
  };

  return createEmptyBoardDocument({
    id: "board-example",
    title: "Minimal Architecture",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: ["production", "api-to-db"],
        background: {
          type: "solid",
          color: "#07111f",
        },
      },
    ],
    entities: {
      production,
      api,
      postgres,
      "api-to-db": connector,
    },
  });
}

type CanvasListener = (event: Event) => void;

class FakeCanvas {
  readonly style: Record<string, string> = {};
  width = 1;
  height = 1;
  private readonly listeners = new Map<string, CanvasListener>();
  private readonly pointerCaptures = new Set<number>();

  getContext(contextId: string): CanvasRenderingContext2D | null {
    return contextId === "2d" ? ({} as CanvasRenderingContext2D) : null;
  }

  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
  ): void {
    if (typeof listener === "function") {
      this.listeners.set(type, listener);
    }
  }

  removeEventListener(type: string): void {
    this.listeners.delete(type);
  }

  getBoundingClientRect(): DOMRect {
    return {
      left: 0,
      top: 0,
      width: this.width,
      height: this.height,
      right: this.width,
      bottom: this.height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
  }

  setPointerCapture(pointerId: number): void {
    this.pointerCaptures.add(pointerId);
  }

  releasePointerCapture(pointerId: number): void {
    this.pointerCaptures.delete(pointerId);
  }

  hasPointerCapture(pointerId: number): boolean {
    return this.pointerCaptures.has(pointerId);
  }

  dispatchPointer(type: string, init: Partial<PointerEvent>): void {
    const listener = this.listeners.get(type);
    assert.ok(listener, `Expected ${type} listener to be registered`);
    listener(createPointerEvent(init) as Event);
  }
}

function createPointerEvent(
  init: Partial<PointerEvent>,
): Partial<PointerEvent> {
  return {
    button: 0,
    pointerId: 1,
    clientX: 0,
    clientY: 0,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault: () => undefined,
    ...init,
  };
}

test("canvas facade keeps world/screen mapping invertible for current camera", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });

  facade.resize({
    width: 1200,
    height: 800,
    devicePixelRatio: 1,
  });

  const worldPoint = { x: 240, y: 180 };
  const screenPoint = facade.worldToScreen(worldPoint);
  const roundTrip = facade.screenToWorld(screenPoint);

  assert.equal(roundTrip.x, worldPoint.x);
  assert.equal(roundTrip.y, worldPoint.y);
});

test("canvas facade exposes a small document surface snapshot", () => {
  const facade = createCanvasBoardFacade({
    document: createEmptyBoardDocument({
      id: "empty-board",
      title: "Empty",
      revision: 1,
      createdAt: "2026-08-05T00:00:00.000Z",
      updatedAt: "2026-08-05T00:00:00.000Z",
      pages: [{ id: "page-main", name: "Board", rootEntityIds: [] }],
      entities: {},
    }),
  });

  assert.deepEqual(facade.getDocumentSurfaceSnapshot(), {
    documentId: "empty-board",
    title: "Empty",
    pageName: "Board",
    entityCount: 0,
    isEmpty: true,
  });
});

test("canvas facade marks seeded document surface as non-empty", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });

  assert.deepEqual(facade.getDocumentSurfaceSnapshot(), {
    documentId: "board-example",
    title: "Minimal Architecture",
    pageName: "Architecture",
    entityCount: 4,
    isEmpty: false,
  });
});

test("canvas facade dispatch updates history-backed ui state and supports undo/redo", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const snapshots: string[] = [];
  const unsubscribe = facade.subscribeUiState((uiState) => {
    snapshots.push(
      `${uiState.zoom}:${uiState.canUndo}:${uiState.canRedo}:${uiState.selectedIds.join(",")}`,
    );
  });

  const createResult = facade.dispatch({
    id: "create-note",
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
          size: { width: 180, height: 48 },
          visible: true,
          locked: false,
          text: "Hello",
        },
      ],
    },
    metadata: {
      source: "ui",
      timestamp: "2026-08-05T10:00:00.000Z",
    },
  });

  assert.equal(createResult.ok, true);
  assert.equal(facade.uiState.canUndo, true);
  assert.equal(facade.uiState.canRedo, false);

  const undoResult = facade.undo();
  assert.equal(undoResult.ok, true);
  assert.equal(facade.uiState.canUndo, false);
  assert.equal(facade.uiState.canRedo, true);

  const redoResult = facade.redo();
  assert.equal(redoResult.ok, true);
  assert.equal(facade.uiState.canUndo, true);
  assert.equal(facade.uiState.canRedo, false);

  unsubscribe();
  assert.ok(snapshots.length >= 3);
});

test("canvas facade resolves context menu target from hit-test", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });

  facade.resize({
    width: 1200,
    height: 800,
    devicePixelRatio: 1,
  });

  const entityScreenPoint = facade.worldToScreen({ x: 390, y: 320 });
  const entityRequest = facade.requestContextMenu(entityScreenPoint);
  assert.deepEqual(entityRequest.target, {
    type: "entity",
    entityIds: ["api"],
  });
  assert.deepEqual(entityRequest.actions, [
    "inspect-entity",
    "fit-selection",
    "delete-target",
  ]);

  const emptyRequest = facade.requestContextMenu({ x: 24, y: 24 });
  assert.deepEqual(emptyRequest.target, { type: "canvas" });
  assert.deepEqual(emptyRequest.actions, [
    "add-note",
    "open-assets",
    "open-command-palette",
    "open-text-commands",
    "reset-view",
  ]);
});

test("canvas facade supports selection modifiers without Angular owning selection rules", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const canvas = new FakeCanvas();
  facade.attach(canvas as unknown as HTMLCanvasElement);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const apiScreenPoint = facade.worldToScreen({ x: 390, y: 320 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });
  canvas.dispatchPointer("pointerup", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });

  const postgresScreenPoint = facade.worldToScreen({ x: 640, y: 320 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 2,
    clientX: postgresScreenPoint.x,
    clientY: postgresScreenPoint.y,
    shiftKey: true,
  });
  canvas.dispatchPointer("pointerup", {
    pointerId: 2,
    clientX: postgresScreenPoint.x,
    clientY: postgresScreenPoint.y,
    shiftKey: true,
  });

  assert.deepEqual(facade.uiState.selectedIds, ["api", "postgres"]);
});

test("canvas facade keeps Angular ui updates out of continuous drag moves", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const canvas = new FakeCanvas();
  const mutableSnapshots: string[] = [];
  facade.subscribeUiState((uiState) => {
    mutableSnapshots.push(uiState.selectedIds.join(","));
  });

  facade.attach(canvas as unknown as HTMLCanvasElement);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const apiScreenPoint = facade.worldToScreen({ x: 390, y: 320 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });
  const notificationCountAfterDown = mutableSnapshots.length;

  canvas.dispatchPointer("pointermove", {
    pointerId: 1,
    clientX: apiScreenPoint.x + 24,
    clientY: apiScreenPoint.y + 16,
  });
  canvas.dispatchPointer("pointermove", {
    pointerId: 1,
    clientX: apiScreenPoint.x + 48,
    clientY: apiScreenPoint.y + 32,
  });

  assert.equal(mutableSnapshots.length, notificationCountAfterDown);
});

test("canvas facade applies marquee selection at pointerup only", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const canvas = new FakeCanvas();
  const snapshots: string[] = [];
  facade.subscribeUiState((uiState) => {
    snapshots.push(uiState.selectedIds.join(","));
  });

  facade.attach(canvas as unknown as HTMLCanvasElement);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const start = facade.worldToScreen({ x: 40, y: 40 });
  const end = facade.worldToScreen({ x: 720, y: 360 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 1,
    clientX: start.x,
    clientY: start.y,
  });
  const notificationCountAfterDown = snapshots.length;

  canvas.dispatchPointer("pointermove", {
    pointerId: 1,
    clientX: end.x,
    clientY: end.y,
  });
  assert.equal(snapshots.length, notificationCountAfterDown);

  canvas.dispatchPointer("pointerup", {
    pointerId: 1,
    clientX: end.x,
    clientY: end.y,
  });
  assert.deepEqual(facade.uiState.selectedIds, [
    "production",
    "api",
    "postgres",
  ]);
});

test("canvas facade can fit the current selection without mutating document history", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const canvas = new FakeCanvas();
  facade.attach(canvas as unknown as HTMLCanvasElement);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const apiScreenPoint = facade.worldToScreen({ x: 390, y: 320 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });
  canvas.dispatchPointer("pointerup", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });

  facade.fitSelection();

  assert.equal(facade.uiState.canUndo, false);
  assert.equal(facade.uiState.dirty, false);
  assert.ok(facade.uiState.zoom > 1);
});

test("canvas facade exposes a small selection snapshot for Angular inspector", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const canvas = new FakeCanvas();
  facade.attach(canvas as unknown as HTMLCanvasElement);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const apiScreenPoint = facade.worldToScreen({ x: 390, y: 320 });
  canvas.dispatchPointer("pointerdown", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });
  canvas.dispatchPointer("pointerup", {
    pointerId: 1,
    clientX: apiScreenPoint.x,
    clientY: apiScreenPoint.y,
  });

  assert.deepEqual(facade.getSelectionSnapshot(), {
    kind: "single",
    count: 1,
    label: "API",
    items: [
      {
        id: "api",
        type: "shape",
        label: "API",
        locked: false,
        position: { x: 180, y: 200 },
        size: { width: 180, height: 80 },
      },
    ],
    mixedTypes: false,
    lockedCount: 0,
  });
});

test("canvas facade deletes context targets through a command batch and supports undo", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const connectorScreenPoint = facade.worldToScreen({ x: 515, y: 320 });
  const contextBeforeDelete = facade.requestContextMenu(connectorScreenPoint);
  assert.deepEqual(contextBeforeDelete.target, {
    type: "connector",
    connectorId: "api-to-db",
  });

  const deleteResult = facade.deleteEntities(["api-to-db"]);
  assert.equal(deleteResult.ok, true);
  assert.equal(facade.uiState.canUndo, true);

  const contextAfterDelete = facade.requestContextMenu(connectorScreenPoint);
  assert.notDeepEqual(contextAfterDelete.target, contextBeforeDelete.target);

  const undoResult = facade.undo();
  assert.equal(undoResult.ok, true);
  const contextAfterUndo = facade.requestContextMenu(connectorScreenPoint);
  assert.deepEqual(contextAfterUndo.target, {
    type: "connector",
    connectorId: "api-to-db",
  });
});

test("canvas facade returns a cloned document snapshot for persistence", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });

  const snapshot = facade.getDocumentSnapshot();
  snapshot.entities.api!.transform.x = 999;

  assert.equal(facade.getDocumentSnapshot().entities.api!.transform.x, 180);
});

test("canvas facade loads a document as a clean history boundary", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const createResult = facade.dispatch({
    id: "create-note-before-load",
    type: "entity.create",
    payload: {
      entities: [
        {
          id: "note-before-load",
          type: "text",
          pageId: "page-main",
          parentId: null,
          name: "Transient note",
          transform: { x: 24, y: 24, rotation: 0, scaleX: 1, scaleY: 1 },
          size: { width: 180, height: 48 },
          visible: true,
          locked: false,
          text: "This should not survive load",
        },
      ],
    },
  });
  assert.equal(createResult.ok, true);
  assert.equal(facade.uiState.dirty, true);

  facade.loadDocument(
    createEmptyBoardDocument({
      id: "loaded-board",
      title: "Loaded",
      revision: 7,
      createdAt: "2026-08-05T00:00:00.000Z",
      updatedAt: "2026-08-05T00:00:00.000Z",
      pages: [{ id: "page-loaded", name: "Loaded page", rootEntityIds: [] }],
      entities: {},
    }),
  );

  assert.deepEqual(facade.getDocumentSurfaceSnapshot(), {
    documentId: "loaded-board",
    title: "Loaded",
    pageName: "Loaded page",
    entityCount: 0,
    isEmpty: true,
  });
  assert.equal(facade.uiState.canUndo, false);
  assert.equal(facade.uiState.canRedo, false);
  assert.equal(facade.uiState.dirty, false);
  assert.deepEqual(facade.uiState.selectedIds, []);
});

test("canvas facade tracks dirty state from the last clean revision", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });

  const createResult = facade.dispatch({
    id: "create-note-before-clean",
    type: "entity.create",
    payload: {
      entities: [
        {
          id: "clean-marker-note",
          type: "text",
          pageId: "page-main",
          parentId: null,
          name: "Clean marker",
          transform: { x: 24, y: 24, rotation: 0, scaleX: 1, scaleY: 1 },
          size: { width: 180, height: 48 },
          visible: true,
          locked: false,
          text: "Saved baseline",
        },
      ],
    },
  });
  assert.equal(createResult.ok, true);
  assert.equal(facade.uiState.dirty, true);

  facade.markClean();
  assert.equal(facade.uiState.dirty, false);
  assert.equal(facade.uiState.canUndo, true);

  const moveResult = facade.dispatch({
    id: "move-note-after-clean",
    type: "entity.move",
    payload: {
      entityId: "clean-marker-note",
      transform: { x: 72, y: 48, rotation: 0, scaleX: 1, scaleY: 1 },
    },
  });
  assert.equal(moveResult.ok, true);
  assert.equal(facade.uiState.dirty, true);

  const undoResult = facade.undo();
  assert.equal(undoResult.ok, true);
  assert.equal(facade.uiState.dirty, false);
});

test("canvas facade requests and commits text edit without exposing document state", () => {
  const facade = createCanvasBoardFacade({
    document: createSeedDocument(),
  });
  const createResult = facade.dispatch({
    id: "create-editable-note",
    type: "entity.create",
    payload: {
      entities: [
        {
          id: "editable-note",
          type: "text",
          pageId: "page-main",
          parentId: null,
          name: "Editable",
          transform: { x: 760, y: 112, rotation: 0, scaleX: 1, scaleY: 1 },
          size: { width: 240, height: 72 },
          visible: true,
          locked: false,
          text: "Use commands for every persisted edit.",
        },
      ],
    },
  });
  assert.equal(createResult.ok, true);
  facade.resize({ width: 1200, height: 800, devicePixelRatio: 1 });

  const textScreenPoint = facade.worldToScreen({ x: 880, y: 140 });
  const request = facade.requestTextEdit(textScreenPoint);

  assert.equal(request?.entityId, "editable-note");
  assert.equal(request?.text, "Use commands for every persisted edit.");
  assert.ok(request.screenBounds.width > 0);
  assert.ok(request.screenBounds.height > 0);

  const result = facade.setText("editable-note", "Edited through overlay");
  assert.equal(result.ok, true);
  assert.equal(
    facade.getDocumentSnapshot().entities["editable-note"]?.type,
    "text",
  );
  assert.equal(
    facade.getDocumentSnapshot().entities["editable-note"]?.type === "text"
      ? facade.getDocumentSnapshot().entities["editable-note"].text
      : "",
    "Edited through overlay",
  );
});
