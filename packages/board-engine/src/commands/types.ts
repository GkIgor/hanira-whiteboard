import type {
  BoardDocument,
  BoardEntity,
  ContainerEntity,
  ContainerLayout,
  EntityId,
  EntityPlacement,
  EntitySnapshot,
  PageId,
  Point,
  Transform,
  Viewport,
  SnapshotAsset,
} from "../document/types.ts";

export type ToolId = "select" | "pan";

export interface BoardUiState {
  readonly selectedIds: readonly EntityId[];
  readonly activeTool: ToolId;
  readonly zoom: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly dirty: boolean;
}

export interface CommandMetadata {
  readonly source?: "user" | "ui" | "dsl" | "ai" | "importer" | "system";
  readonly timestamp?: string;
}

export interface CommandPreconditions {
  readonly entityExists?: ReadonlySet<EntityId>;
  readonly entityDoesNotExist?: ReadonlySet<EntityId>;
  readonly entityType?: Readonly<Record<EntityId, BoardEntity["type"]>>;
  readonly parentIs?: Readonly<Record<EntityId, EntityId | null>>;
}

interface BaseCommand<TType extends string, TPayload> {
  readonly id: string;
  readonly type: TType;
  readonly payload: TPayload;
  readonly preconditions?: CommandPreconditions;
  readonly metadata?: CommandMetadata;
}

export type EntityCreateCommand = BaseCommand<
  "entity.create",
  {
    readonly entities: readonly BoardEntity[];
    readonly placements?: Readonly<Record<EntityId, EntityPlacement>>;
  }
>;

export type EntityMoveCommand = BaseCommand<
  "entity.move",
  {
    readonly entityId: EntityId;
    readonly transform: Transform;
  }
>;

export type EntityDeleteCommand = BaseCommand<
  "entity.delete",
  {
    readonly entityId: EntityId;
  }
>;

export type EntityReparentCommand = BaseCommand<
  "entity.reparent",
  {
    readonly entityId: EntityId;
    readonly pageId: PageId;
    readonly parentId: EntityId | null;
    readonly index: number;
    readonly transform?: Transform;
  }
>;

export type EntitySetTextCommand = BaseCommand<
  "entity.set-text",
  {
    readonly entityId: EntityId;
    readonly text: string;
  }
>;

export type ContainerSetLayoutCommand = BaseCommand<
  "container.set-layout",
  {
    readonly containerId: EntityId;
    readonly layout: ContainerLayout;
  }
>;

export type ContainerSetCollapsedCommand = BaseCommand<
  "container.set-collapsed",
  {
    readonly containerId: EntityId;
    readonly collapsed: boolean;
  }
>;

export type ContainerResizeCommand = BaseCommand<
  "container.resize",
  {
    readonly containerId: EntityId;
    readonly size: ContainerEntity["size"];
  }
>;

export type ContainerApplyLayoutCommand = BaseCommand<
  "container.apply-layout",
  {
    readonly containerId: EntityId;
    readonly transforms?: Readonly<Record<EntityId, Transform>>;
  }
>;

export type AssetUpsertSnapshotCommand = BaseCommand<
  "asset.upsert-snapshot",
  {
    readonly snapshot: SnapshotAsset;
  }
>;

export type AssetRemoveSnapshotCommand = BaseCommand<
  "asset.remove-snapshot",
  {
    readonly snapshotHash: string;
  }
>;

export type BoardCommand =
  | EntityCreateCommand
  | EntityMoveCommand
  | EntityDeleteCommand
  | EntityReparentCommand
  | EntitySetTextCommand
  | ContainerSetLayoutCommand
  | ContainerSetCollapsedCommand
  | ContainerResizeCommand
  | ContainerApplyLayoutCommand
  | AssetUpsertSnapshotCommand
  | AssetRemoveSnapshotCommand;

export interface BoardCommandBatch {
  readonly protocolVersion: 1;
  readonly id: string;
  readonly documentId: string;
  readonly baseRevision: number;
  readonly idempotencyKey?: string;
  readonly dryRun: boolean;
  readonly commands: readonly BoardCommand[];
  readonly metadata?: {
    readonly source?: CommandMetadata["source"];
    readonly description?: string;
  };
}

export interface ChangeSet {
  readonly createdEntityIds: readonly EntityId[];
  readonly updatedEntityIds: readonly EntityId[];
  readonly deletedEntityIds: readonly EntityId[];
  readonly pageIds: readonly PageId[];
  readonly documentUpdated: boolean;
}

export interface CommandError {
  readonly code: string;
  readonly message: string;
  readonly commandId?: string;
  readonly path?: string;
}

export interface CommandSuccess {
  readonly ok: true;
  readonly document: BoardDocument;
  readonly inverse: BoardCommand;
  readonly changeSet: ChangeSet;
}

export interface CommandFailure {
  readonly ok: false;
  readonly error: CommandError;
}

export type CommandResult = CommandSuccess | CommandFailure;

export interface BatchSuccess {
  readonly ok: true;
  readonly document: BoardDocument;
  readonly inverse: BoardCommandBatch;
  readonly changeSet: ChangeSet;
}

export interface BatchFailure {
  readonly ok: false;
  readonly error: CommandError;
}

export type BatchResult = BatchSuccess | BatchFailure;

export interface HistoryEntry {
  readonly batch: BoardCommandBatch;
  readonly inverse: BoardCommandBatch;
  readonly changeSet: ChangeSet;
}

export interface CommandHistoryState {
  readonly document: BoardDocument;
  readonly undoStack: readonly HistoryEntry[];
  readonly redoStack: readonly HistoryEntry[];
}

export interface UndoRedoSuccess {
  readonly ok: true;
  readonly history: CommandHistoryState;
  readonly changeSet: ChangeSet;
}

export interface UndoRedoFailure {
  readonly ok: false;
  readonly error: CommandError;
}

export type UndoRedoResult = UndoRedoSuccess | UndoRedoFailure;

export interface DeletedEntitySnapshot extends EntitySnapshot {}

export interface ContextMenuRequest {
  readonly screenPosition: Point;
  readonly target:
    | { readonly type: "canvas" }
    | { readonly type: "entity"; readonly entityIds: readonly EntityId[] }
    | { readonly type: "connector"; readonly connectorId: EntityId };
  readonly actions: readonly string[];
}

export interface SelectionSnapshotItem {
  readonly id: EntityId;
  readonly type: BoardEntity["type"];
  readonly label: string;
  readonly locked: boolean;
  readonly position: Point;
  readonly size: {
    readonly width: number;
    readonly height: number;
  };
}

export interface SelectionSnapshot {
  readonly kind: "none" | "single" | "multiple";
  readonly count: number;
  readonly label: string;
  readonly items: readonly SelectionSnapshotItem[];
  readonly mixedTypes: boolean;
  readonly lockedCount: number;
}

export interface DocumentSurfaceSnapshot {
  readonly documentId: string;
  readonly title: string;
  readonly pageName: string;
  readonly entityCount: number;
  readonly isEmpty: boolean;
}

export interface TextEditRequest {
  readonly entityId: EntityId;
  readonly text: string;
  readonly screenBounds: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

export interface BoardFacade {
  readonly uiState: BoardUiState;

  subscribeUiState(listener: (uiState: BoardUiState) => void): () => void;
  attach(canvas: HTMLCanvasElement): void;
  resize(viewport: Viewport): void;
  dispatch(command: BoardCommand): CommandResult;
  dispatchBatch(batch: BoardCommandBatch): BatchResult;
  deleteEntities(entityIds: readonly EntityId[]): BatchResult;
  getDocumentSnapshot(): BoardDocument;
  loadDocument(document: BoardDocument): void;
  markClean(): void;
  undo(): UndoRedoResult;
  redo(): UndoRedoResult;
  resetView(): void;
  fitSelection(): void;
  getDocumentSurfaceSnapshot(): DocumentSurfaceSnapshot;
  getSelectionSnapshot(): SelectionSnapshot;
  requestContextMenu(screenPoint: Point): ContextMenuRequest;
  requestTextEdit(screenPoint: Point): TextEditRequest | null;
  setText(entityId: EntityId, text: string): CommandResult;
  worldToScreen(worldPoint: Point): Point;
  screenToWorld(screenPoint: Point): Point;
  destroy(): void;
}
