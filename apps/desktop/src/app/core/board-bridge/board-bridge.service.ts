import { Injectable, signal } from "@angular/core";
import {
  createCanvasBoardFacade,
  createEmptyBoardDocument,
  type BoardCommand,
  type BoardCommandBatch,
  type BoardDocument,
  type BoardUiState,
  type BatchResult,
  type CommandResult,
  type ContextMenuRequest,
  type DocumentSurfaceSnapshot,
  type Point,
  type SelectionSnapshot,
  type SnapshotAsset,
  type TextEditRequest,
  type Viewport,
} from "@hanira/board-engine";
import type { CompiledAsset } from "../tauri/asset-pack.gateway";

const INITIAL_UI_STATE: BoardUiState = {
  selectedIds: [],
  activeTool: "select",
  zoom: 1,
  canUndo: false,
  canRedo: false,
  dirty: false,
};

const INITIAL_SELECTION_SNAPSHOT: SelectionSnapshot = {
  kind: "none",
  count: 0,
  label: "No selection",
  items: [],
  mixedTypes: false,
  lockedCount: 0,
};

const INITIAL_DOCUMENT_SURFACE_SNAPSHOT: DocumentSurfaceSnapshot = {
  documentId: "",
  title: "Untitled",
  pageName: "Untitled page",
  entityCount: 0,
  isEmpty: true,
};

@Injectable({ providedIn: "root" })
export class BoardBridgeService {
  private readonly uiStateSignal = signal<BoardUiState>(INITIAL_UI_STATE);
  private readonly selectionSnapshotSignal = signal<SelectionSnapshot>(
    INITIAL_SELECTION_SNAPSHOT,
  );
  private readonly documentSurfaceSnapshotSignal =
    signal<DocumentSurfaceSnapshot>(INITIAL_DOCUMENT_SURFACE_SNAPSHOT);
  private readonly facade = createCanvasBoardFacade({
    document: createSampleBoardDocument(),
  });
  private readonly unsubscribeUiState = this.facade.subscribeUiState(
    (uiState) => {
      this.uiStateSignal.set(uiState);
      this.selectionSnapshotSignal.set(this.facade.getSelectionSnapshot());
      this.documentSurfaceSnapshotSignal.set(
        this.facade.getDocumentSurfaceSnapshot(),
      );
    },
  );

  readonly uiState = this.uiStateSignal.asReadonly();
  readonly selectionSnapshot = this.selectionSnapshotSignal.asReadonly();
  readonly documentSurfaceSnapshot =
    this.documentSurfaceSnapshotSignal.asReadonly();

  attach(canvas: HTMLCanvasElement): void {
    this.facade.attach(canvas);
  }

  resize(viewport: Viewport): void {
    this.facade.resize(viewport);
  }

  dispatch(command: BoardCommand): CommandResult {
    return this.facade.dispatch(command);
  }

  dispatchBatch(batch: BoardCommandBatch): BatchResult {
    return this.facade.dispatchBatch(batch);
  }

  deleteSelection(): BatchResult {
    return this.facade.deleteEntities(this.uiState().selectedIds);
  }

  deleteTarget(request: ContextMenuRequest): BatchResult {
    if (request.target.type === "canvas") {
      return this.facade.deleteEntities([]);
    }

    if (request.target.type === "connector") {
      return this.facade.deleteEntities([request.target.connectorId]);
    }

    return this.facade.deleteEntities(request.target.entityIds);
  }

  requestContextMenu(screenPoint: Point): ContextMenuRequest {
    return this.facade.requestContextMenu(screenPoint);
  }

  requestTextEdit(screenPoint: Point): TextEditRequest | null {
    return this.facade.requestTextEdit(screenPoint);
  }

  setText(entityId: string, text: string): CommandResult {
    return this.facade.setText(entityId, text);
  }

  worldToScreen(worldPoint: Point): Point {
    return this.facade.worldToScreen(worldPoint);
  }

  screenToWorld(screenPoint: Point): Point {
    return this.facade.screenToWorld(screenPoint);
  }

  addDemoNote(): void {
    const noteId = `note-${Date.now()}`;
    this.facade.dispatch({
      id: `create-${noteId}`,
      type: "entity.create",
      payload: {
        entities: [
          {
            id: noteId,
            type: "text",
            pageId: "page-main",
            parentId: null,
            name: "Quick note",
            transform: {
              x: 160 + this.uiState().selectedIds.length * 24,
              y: 96 + this.uiState().selectedIds.length * 18,
              rotation: 0,
              scaleX: 1,
              scaleY: 1,
            },
            size: {
              width: 220,
              height: 64,
            },
            visible: true,
            locked: false,
            text: "New note from Angular surface",
            style: {
              color: "#f8fafc",
            },
          },
        ],
      },
      metadata: {
        source: "ui",
        timestamp: new Date().toISOString(),
      },
    });
  }

  insertCompiledAsset(compiled: CompiledAsset, label: string): BatchResult {
    const entityId = `asset-${Date.now()}`;
    const snapshot: SnapshotAsset = {
      snapshotHash: compiled.snapshotHash,
      mediaType: compiled.mediaType,
      byteLength: JSON.stringify(compiled.compiled).length,
      source: {
        packId: compiled.packId,
        assetId: compiled.assetId,
        packVersion: compiled.packVersion,
      },
      provenance: {
        sourceHash: compiled.sourceHash,
        compiledHash: compiled.compiledHash,
      },
      compiled: compiled.compiled,
    };

    return this.facade.dispatchBatch({
      protocolVersion: 1,
      id: `insert-${entityId}`,
      documentId: this.getDocumentSnapshot().id,
      baseRevision: this.getDocumentSnapshot().revision,
      dryRun: false,
      metadata: {
        source: "ui",
        description: `Insert asset ${compiled.packId}:${compiled.assetId}`,
      },
      commands: [
        {
          id: `snapshot-${entityId}`,
          type: "asset.upsert-snapshot",
          payload: {
            snapshot,
          },
          metadata: {
            source: "ui",
            timestamp: new Date().toISOString(),
          },
        },
        {
          id: `create-${entityId}`,
          type: "entity.create",
          payload: {
            entities: [
              {
                id: entityId,
                type: "asset",
                pageId: "page-main",
                parentId: null,
                name: label,
                transform: {
                  x: 240 + this.uiState().selectedIds.length * 24,
                  y: 160 + this.uiState().selectedIds.length * 24,
                  rotation: 0,
                  scaleX: 1,
                  scaleY: 1,
                },
                size: {
                  width: 96,
                  height: 96,
                },
                visible: true,
                locked: false,
                asset: {
                  snapshotHash: compiled.snapshotHash,
                  source: snapshot.source,
                },
              },
            ],
          },
          metadata: {
            source: "ui",
            timestamp: new Date().toISOString(),
          },
        },
      ],
    });
  }

  undo(): void {
    this.facade.undo();
  }

  redo(): void {
    this.facade.redo();
  }

  resetView(): void {
    this.facade.resetView();
  }

  fitSelection(): void {
    this.facade.fitSelection();
  }

  getDocumentSnapshot(): BoardDocument {
    return this.facade.getDocumentSnapshot();
  }

  loadDocument(document: BoardDocument): void {
    this.facade.loadDocument(document);
  }

  markClean(): void {
    this.facade.markClean();
  }

  destroy(): void {
    this.facade.destroy();
  }
}

function createSampleBoardDocument(): BoardDocument {
  return createEmptyBoardDocument({
    id: "board-sample",
    title: "Hanira Vertical Slice",
    revision: 1,
    createdAt: "2026-08-05T00:00:00.000Z",
    updatedAt: "2026-08-05T00:00:00.000Z",
    pages: [
      {
        id: "page-main",
        name: "Architecture",
        rootEntityIds: ["production", "api-to-db", "ops-note"],
        background: {
          type: "solid",
          color: "#07111f",
        },
      },
    ],
    entities: {
      production: {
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
      },
      api: {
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
      },
      postgres: {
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
      },
      "api-to-db": {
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
          mode: "orthogonal",
          waypoints: [],
        },
        label: "Query flow",
      },
      "ops-note": {
        id: "ops-note",
        type: "text",
        pageId: "page-main",
        parentId: null,
        name: "Ops note",
        transform: { x: 760, y: 112, rotation: 0, scaleX: 1, scaleY: 1 },
        size: { width: 240, height: 72 },
        visible: true,
        locked: false,
        text: "Use commands for every persisted edit.",
      },
    },
  });
}
