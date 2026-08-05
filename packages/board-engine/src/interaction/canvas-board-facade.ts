import {
  commitBoardCommandBatch,
  createCommandHistoryState,
  redoLastBatch,
  undoLastBatch,
} from "../commands/history.ts";
import type {
  BoardCommand,
  BoardCommandBatch,
  BoardFacade,
  BoardUiState,
  BatchResult,
  CommandResult,
  ContextMenuRequest,
  DocumentSurfaceSnapshot,
  SelectionSnapshot,
  TextEditRequest,
  UndoRedoResult,
} from "../commands/types.ts";
import type {
  BoardDocument,
  EntityId,
  Point,
  Viewport,
} from "../document/types.ts";
import {
  createCameraState,
  fitCameraToBounds,
  panCamera,
  screenToWorld,
  worldToScreen,
  zoomCameraAtScreenPoint,
  type CameraState,
} from "./camera.ts";
import { renderCanvas2D } from "../renderer/canvas2d-renderer.ts";
import { getWorldFrame } from "../geometry/hierarchy.ts";
import { hitTestDocument } from "../selection/hit-test.ts";
import {
  buildSpatialIndex,
  getEntitySpatialBounds,
  unionBounds,
  type SpatialIndex,
} from "../spatial/spatial-index.ts";
import {
  hasMarqueeArea,
  selectEntityIdsInMarquee,
  startMarqueeSelection,
  updateMarqueeSelection,
  type MarqueeSelectionState,
} from "../selection/marquee.ts";
import {
  resolveSelection,
  type SelectionModifier,
} from "../selection/model.ts";
import {
  buildEntityDragPreviewMap,
  hasEntityDragMoved,
  startEntityDrag,
  updateEntityDrag,
  type EntityDragState,
} from "./transient-drag.ts";

const INITIAL_UI_STATE: BoardUiState = {
  selectedIds: [],
  activeTool: "select",
  zoom: 1,
  canUndo: false,
  canRedo: false,
  dirty: false,
};

interface PanInteractionState {
  readonly mode: "panning";
  readonly pointerId: number;
  readonly startScreenPoint: Point;
  readonly startCamera: CameraState;
}

interface IdleInteractionState {
  readonly mode: "idle";
}

type InteractionState =
  | IdleInteractionState
  | PanInteractionState
  | EntityDragState;
type InteractionStateWithMarquee = InteractionState | MarqueeSelectionState;

const IDLE_INTERACTION: IdleInteractionState = { mode: "idle" };

export interface CanvasBoardFacadeOptions {
  readonly document: BoardDocument;
  readonly initialViewport?: Viewport;
  readonly initialCamera?: Partial<CameraState>;
}

export class CanvasBoardFacade implements BoardFacade {
  private readonly options: CanvasBoardFacadeOptions;
  private history;
  private cleanDocumentFingerprint: string;
  private dirtyValue = false;
  private spatialIndex: SpatialIndex;
  private viewport: Viewport;
  private camera: CameraState;
  private interaction: InteractionStateWithMarquee = IDLE_INTERACTION;
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private frameHandle: number | null = null;
  private uiStateValue: BoardUiState = INITIAL_UI_STATE;
  private readonly listeners = new Set<(uiState: BoardUiState) => void>();

  constructor(options: CanvasBoardFacadeOptions) {
    this.options = options;
    this.history = createCommandHistoryState(options.document);
    this.spatialIndex = buildSpatialIndex(options.document);
    this.viewport = options.initialViewport ?? {
      width: 1,
      height: 1,
      devicePixelRatio: 1,
    };
    this.camera = createCameraState(options.initialCamera);
    this.cleanDocumentFingerprint = createDocumentFingerprint(options.document);
    this.syncUiState();
  }

  get uiState(): BoardUiState {
    return this.uiStateValue;
  }

  subscribeUiState(listener: (uiState: BoardUiState) => void): () => void {
    this.listeners.add(listener);
    listener(this.uiStateValue);

    return () => {
      this.listeners.delete(listener);
    };
  }

  attach(canvas: HTMLCanvasElement): void {
    if (this.canvas === canvas) {
      this.requestRender();
      return;
    }

    this.detachCanvas();

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    this.canvas = canvas;
    this.context = context;
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerup", this.handlePointerUp);
    canvas.addEventListener("pointercancel", this.handlePointerUp);
    canvas.addEventListener("pointerleave", this.handlePointerLeave);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });

    this.resize(this.viewport);
    this.requestRender();
  }

  resize(viewport: Viewport): void {
    this.viewport = {
      width: Math.max(1, Math.round(viewport.width)),
      height: Math.max(1, Math.round(viewport.height)),
      devicePixelRatio: Math.max(1, viewport.devicePixelRatio || 1),
    };

    if (this.canvas) {
      this.canvas.width = Math.max(
        1,
        Math.round(this.viewport.width * this.viewport.devicePixelRatio),
      );
      this.canvas.height = Math.max(
        1,
        Math.round(this.viewport.height * this.viewport.devicePixelRatio),
      );
      this.canvas.style.width = `${this.viewport.width}px`;
      this.canvas.style.height = `${this.viewport.height}px`;
    }

    this.requestRender();
  }

  dispatch(command: BoardCommand): CommandResult {
    const batch: BoardCommandBatch = {
      protocolVersion: 1,
      id: `ui:${command.id}`,
      documentId: this.history.document.id,
      baseRevision: this.history.document.revision,
      dryRun: false,
      commands: [command],
    };
    const result = this.dispatchBatch(batch);

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    return {
      ok: true,
      document: result.document,
      inverse: result.inverse.commands[0]!,
      changeSet: result.changeSet,
    };
  }

  dispatchBatch(batch: BoardCommandBatch): BatchResult {
    const result = commitBoardCommandBatch(this.history, batch);

    if (!result.ok) {
      return result;
    }

    this.history = result.history;
    this.spatialIndex = buildSpatialIndex(result.history.document);
    this.refreshDirtyValue();
    this.syncUiState({
      selectedIds: this.uiStateValue.selectedIds.filter(
        (entityId) => result.history.document.entities[entityId],
      ),
    });
    this.requestRender();

    return {
      ok: true,
      document: result.history.document,
      inverse: result.history.undoStack.at(-1)!.inverse,
      changeSet: result.changeSet,
    };
  }

  deleteEntities(entityIds: readonly EntityId[]): BatchResult {
    const rootEntityIds = filterNestedEntityIds(
      this.history.document,
      entityIds,
    );
    if (rootEntityIds.length === 0) {
      return {
        ok: false,
        error: {
          code: "selection.empty",
          message: "No selected entity can be deleted.",
        },
      };
    }

    return this.dispatchBatch({
      protocolVersion: 1,
      id: `ui:delete:${this.history.document.revision + 1}`,
      documentId: this.history.document.id,
      baseRevision: this.history.document.revision,
      dryRun: false,
      commands: rootEntityIds.map((entityId) => ({
        id: `delete-${entityId}-${this.history.document.revision + 1}`,
        type: "entity.delete",
        payload: {
          entityId,
        },
        metadata: {
          source: "ui",
          timestamp: new Date().toISOString(),
        },
      })),
      metadata: {
        source: "ui",
        description: "Delete selected entities",
      },
    });
  }

  getDocumentSnapshot(): BoardDocument {
    return structuredClone(this.history.document);
  }

  loadDocument(document: BoardDocument): void {
    this.history = createCommandHistoryState(document);
    this.cleanDocumentFingerprint = createDocumentFingerprint(document);
    this.dirtyValue = false;
    this.spatialIndex = buildSpatialIndex(document);
    this.interaction = IDLE_INTERACTION;
    this.syncUiState({
      selectedIds: [],
      activeTool: "select",
    });
    this.notifyUiState();
    this.requestRender();
  }

  markClean(): void {
    this.cleanDocumentFingerprint = createDocumentFingerprint(
      this.history.document,
    );
    this.dirtyValue = false;
    this.syncUiState();
  }

  undo(): UndoRedoResult {
    const result = undoLastBatch(this.history);
    return this.applyHistoryTransition(result);
  }

  redo(): UndoRedoResult {
    const result = redoLastBatch(this.history);
    return this.applyHistoryTransition(result);
  }

  resetView(): void {
    this.camera = createCameraState(this.options.initialCamera);
    this.syncUiState();
    this.requestRender();
  }

  fitSelection(): void {
    const selectedBounds = this.uiStateValue.selectedIds
      .map((entityId) => this.history.document.entities[entityId])
      .filter((entity) => entity !== undefined)
      .map((entity) => getEntitySpatialBounds(this.history.document, entity));

    if (selectedBounds.length === 0) {
      return;
    }

    this.camera = fitCameraToBounds(unionBounds(selectedBounds), this.viewport);
    this.syncUiState();
    this.requestRender();
  }

  getDocumentSurfaceSnapshot(): DocumentSurfaceSnapshot {
    const page = this.history.document.pages[0];
    const rootEntityCount = page?.rootEntityIds.length ?? 0;

    return {
      documentId: this.history.document.id,
      title: this.history.document.title,
      pageName: page?.name ?? "Untitled page",
      entityCount: Object.keys(this.history.document.entities).length,
      isEmpty: rootEntityCount === 0,
    };
  }

  getSelectionSnapshot(): SelectionSnapshot {
    const items = this.uiStateValue.selectedIds
      .map((entityId) => this.history.document.entities[entityId])
      .filter((entity) => entity !== undefined)
      .map((entity) => ({
        id: entity.id,
        type: entity.type,
        label: entity.name ?? entity.id,
        locked: entity.locked,
        position: {
          x: entity.transform.x,
          y: entity.transform.y,
        },
        size: {
          width: entity.size.width,
          height: entity.size.height,
        },
      }));
    const typeSet = new Set(items.map((item) => item.type));
    const lockedCount = items.filter((item) => item.locked).length;

    if (items.length === 0) {
      return {
        kind: "none",
        count: 0,
        label: "No selection",
        items,
        mixedTypes: false,
        lockedCount: 0,
      };
    }

    if (items.length === 1) {
      return {
        kind: "single",
        count: 1,
        label: items[0]!.label,
        items,
        mixedTypes: false,
        lockedCount,
      };
    }

    return {
      kind: "multiple",
      count: items.length,
      label: `${items.length} selected`,
      items,
      mixedTypes: typeSet.size > 1,
      lockedCount,
    };
  }

  requestContextMenu(screenPoint: Point): ContextMenuRequest {
    const hit = hitTestDocument(
      this.history.document,
      this.screenToWorld(screenPoint),
      this.camera,
      this.spatialIndex,
    );

    if (!hit) {
      return {
        screenPosition: screenPoint,
        target: { type: "canvas" },
        actions: [
          "add-note",
          "open-assets",
          "open-command-palette",
          "open-text-commands",
          "reset-view",
        ],
      };
    }

    if (hit.type === "connector") {
      return {
        screenPosition: screenPoint,
        target: { type: "connector", connectorId: hit.id },
        actions: ["inspect-connector", "delete-target"],
      };
    }

    return {
      screenPosition: screenPoint,
      target: { type: "entity", entityIds: [hit.id] },
      actions: ["inspect-entity", "fit-selection", "delete-target"],
    };
  }

  requestTextEdit(screenPoint: Point): TextEditRequest | null {
    const hit = hitTestDocument(
      this.history.document,
      this.screenToWorld(screenPoint),
      this.camera,
      this.spatialIndex,
    );

    if (!hit || hit.type !== "text") {
      return null;
    }

    const frame = getWorldFrame(this.history.document, hit);
    const topLeft = this.worldToScreen({ x: frame.x, y: frame.y });
    return {
      entityId: hit.id,
      text: hit.text,
      screenBounds: {
        x: topLeft.x,
        y: topLeft.y,
        width: frame.width * this.camera.zoom,
        height: frame.height * this.camera.zoom,
      },
    };
  }

  setText(entityId: EntityId, text: string): CommandResult {
    return this.dispatch({
      id: `set-text-${entityId}-${this.history.document.revision + 1}`,
      type: "entity.set-text",
      payload: {
        entityId,
        text,
      },
      metadata: {
        source: "ui",
        timestamp: new Date().toISOString(),
      },
    });
  }

  worldToScreen(worldPoint: Point): Point {
    return worldToScreen(worldPoint, this.camera, this.viewport);
  }

  screenToWorld(screenPoint: Point): Point {
    return screenToWorld(screenPoint, this.camera, this.viewport);
  }

  destroy(): void {
    this.detachCanvas();
    if (
      this.frameHandle !== null &&
      typeof cancelAnimationFrame === "function"
    ) {
      cancelAnimationFrame(this.frameHandle);
      this.frameHandle = null;
    }
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (!this.canvas) {
      return;
    }

    const screenPoint = this.toScreenPoint(event);

    if (event.button === 1) {
      event.preventDefault();
      this.canvas.setPointerCapture(event.pointerId);
      this.interaction = {
        mode: "panning",
        pointerId: event.pointerId,
        startScreenPoint: screenPoint,
        startCamera: { ...this.camera },
      };
      this.syncUiState({ activeTool: "pan" });
      return;
    }

    if (event.button !== 0) {
      return;
    }

    const selectionModifier = selectionModifierFromEvent(event);
    const hit = hitTestDocument(
      this.history.document,
      this.screenToWorld(screenPoint),
      this.camera,
      this.spatialIndex,
    );
    const selectedIds =
      hit && hit.type !== "connector"
        ? resolveSelection(
            this.uiStateValue.selectedIds,
            [hit.id],
            selectionModifier,
          )
        : selectionModifier === "replace"
          ? []
          : this.uiStateValue.selectedIds;
    this.syncUiState({
      selectedIds,
      activeTool: "select",
    });

    if (hit && hit.type !== "connector" && selectedIds.includes(hit.id)) {
      this.canvas.setPointerCapture(event.pointerId);
      this.interaction = startEntityDrag(
        this.history.document,
        hit,
        event.pointerId,
        this.screenToWorld(screenPoint),
      );
    } else if (!hit) {
      this.canvas.setPointerCapture(event.pointerId);
      this.interaction = startMarqueeSelection(
        event.pointerId,
        this.screenToWorld(screenPoint),
        this.uiStateValue.selectedIds,
        selectionModifier,
      );
    } else {
      this.interaction = IDLE_INTERACTION;
    }

    this.requestRender();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.interaction.mode === "idle") {
      return;
    }

    if (event.pointerId !== this.interaction.pointerId) {
      return;
    }

    const currentScreenPoint = this.toScreenPoint(event);
    if (this.interaction.mode === "panning") {
      this.camera = panCamera(
        this.interaction.startCamera,
        this.interaction.startScreenPoint,
        currentScreenPoint,
      );
    }

    if (this.interaction.mode === "dragging-entity") {
      this.interaction = updateEntityDrag(
        this.interaction,
        this.screenToWorld(currentScreenPoint),
      );
    }

    if (this.interaction.mode === "marquee-selecting") {
      this.interaction = updateMarqueeSelection(
        this.interaction,
        this.screenToWorld(currentScreenPoint),
      );
    }

    this.requestRender();
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (!this.canvas || this.interaction.mode === "idle") {
      return;
    }

    if (event.pointerId !== this.interaction.pointerId) {
      return;
    }

    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }

    if (
      this.interaction.mode === "dragging-entity" &&
      hasEntityDragMoved(this.interaction)
    ) {
      this.dispatch({
        id: `move-${this.interaction.entityId}-${this.history.document.revision + 1}`,
        type: "entity.move",
        payload: {
          entityId: this.interaction.entityId,
          transform: this.interaction.previewTransform,
        },
        metadata: {
          source: "ui",
          timestamp: new Date().toISOString(),
        },
      });
    }

    if (this.interaction.mode === "marquee-selecting") {
      this.syncUiState({
        selectedIds: hasMarqueeArea(this.interaction)
          ? resolveSelection(
              this.interaction.baseSelectedIds,
              selectEntityIdsInMarquee(
                this.spatialIndex,
                this.history.document.pages[0]?.id,
                this.interaction,
              ),
              this.interaction.modifier,
            )
          : this.interaction.modifier === "replace"
            ? []
            : this.interaction.baseSelectedIds,
      });
    }

    this.interaction = IDLE_INTERACTION;
    this.syncUiState({ activeTool: "select" });
    this.requestRender();
  };

  private readonly handlePointerLeave = (): void => {
    if (this.interaction.mode === "idle") {
      return;
    }

    this.interaction = IDLE_INTERACTION;
    this.syncUiState({ activeTool: "select" });
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();

    const screenPoint = this.toScreenPoint(event);
    const zoomFactor = event.deltaY < 0 ? 1.08 : 0.92;
    this.camera = zoomCameraAtScreenPoint(
      this.camera,
      this.viewport,
      screenPoint,
      zoomFactor,
    );
    this.syncUiState();
    this.requestRender();
  };

  private applyHistoryTransition(result: UndoRedoResult): UndoRedoResult {
    if (!result.ok) {
      return result;
    }

    this.history = result.history;
    this.spatialIndex = buildSpatialIndex(result.history.document);
    this.refreshDirtyValue();
    this.syncUiState();
    this.requestRender();
    return result;
  }

  private syncUiState(
    overrides: Partial<Pick<BoardUiState, "selectedIds" | "activeTool">> = {},
  ): void {
    const nextState: BoardUiState = {
      selectedIds: overrides.selectedIds ?? this.uiStateValue.selectedIds,
      activeTool: overrides.activeTool ?? this.uiStateValue.activeTool,
      zoom: Number(this.camera.zoom.toFixed(2)),
      canUndo: this.history.undoStack.length > 0,
      canRedo: this.history.redoStack.length > 0,
      dirty: this.dirtyValue,
    };

    if (statesEqual(this.uiStateValue, nextState)) {
      return;
    }

    this.uiStateValue = nextState;
    this.notifyUiState();
  }

  private notifyUiState(): void {
    this.listeners.forEach((listener) => listener(this.uiStateValue));
  }

  private refreshDirtyValue(): void {
    this.dirtyValue =
      createDocumentFingerprint(this.history.document) !==
      this.cleanDocumentFingerprint;
  }

  private detachCanvas(): void {
    if (!this.canvas) {
      return;
    }

    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerUp);
    this.canvas.removeEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas = null;
    this.context = null;
    this.interaction = IDLE_INTERACTION;
  }

  private requestRender(): void {
    if (
      this.frameHandle !== null ||
      typeof requestAnimationFrame !== "function"
    ) {
      return;
    }

    this.frameHandle = requestAnimationFrame(() => {
      this.frameHandle = null;
      this.render();
    });
  }

  private render(): void {
    if (!this.context) {
      return;
    }

    renderCanvas2D(this.context, {
      document: this.history.document,
      camera: this.camera,
      viewport: this.viewport,
      selectedIds: this.uiStateValue.selectedIds,
      spatialIndex: this.spatialIndex,
      previewTransforms:
        this.interaction.mode === "dragging-entity"
          ? buildEntityDragPreviewMap(this.interaction)
          : {},
      marqueeSelection:
        this.interaction.mode === "marquee-selecting" ? this.interaction : null,
    });
  }

  private toScreenPoint(event: MouseEvent | PointerEvent | WheelEvent): Point {
    if (!this.canvas) {
      return { x: 0, y: 0 };
    }

    const bounds = this.canvas.getBoundingClientRect();

    return {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
  }
}

export function createCanvasBoardFacade(
  options: CanvasBoardFacadeOptions,
): CanvasBoardFacade {
  return new CanvasBoardFacade(options);
}

function statesEqual(left: BoardUiState, right: BoardUiState): boolean {
  return (
    left.activeTool === right.activeTool &&
    left.zoom === right.zoom &&
    left.canUndo === right.canUndo &&
    left.canRedo === right.canRedo &&
    left.dirty === right.dirty &&
    left.selectedIds.length === right.selectedIds.length &&
    left.selectedIds.every((id, index) => id === right.selectedIds[index])
  );
}

function createDocumentFingerprint(document: BoardDocument): string {
  return JSON.stringify({
    schemaVersion: document.schemaVersion,
    id: document.id,
    title: document.title,
    createdAt: document.createdAt,
    pages: document.pages,
    entities: document.entities,
    assets: document.assets,
    styles: document.styles ?? null,
    extensions: document.extensions ?? null,
  });
}

function selectionModifierFromEvent(event: MouseEvent): SelectionModifier {
  if (event.altKey) {
    return "subtract";
  }

  if (event.ctrlKey || event.metaKey) {
    return "toggle";
  }

  if (event.shiftKey) {
    return "add";
  }

  return "replace";
}

function filterNestedEntityIds(
  document: BoardDocument,
  entityIds: readonly EntityId[],
): readonly EntityId[] {
  const selected = new Set(
    entityIds.filter((entityId) => document.entities[entityId]),
  );

  return entityIds.filter((entityId) => {
    const entity = document.entities[entityId];
    if (!entity) {
      return false;
    }

    let parentId = entity.parentId;
    while (parentId) {
      if (selected.has(parentId)) {
        return false;
      }
      parentId = document.entities[parentId]?.parentId ?? null;
    }

    return true;
  });
}
