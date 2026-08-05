import { validateBoardDocument } from "../document/validation.ts";
import {
  getDescendantIds,
  getLocalTransformForWorldPosition,
  getWorldTransform,
} from "../geometry/hierarchy.ts";
import { proposeContainerLayout } from "../layout/container-layout.ts";
import type {
  BoardDocument,
  BoardEntity,
  BoardPage,
  ContainerEntity,
  EntityId,
  EntityPlacement,
  EntitySnapshot,
  PageId,
  SnapshotAsset,
  TextEntity,
  Transform,
} from "../document/types.ts";
import type {
  BatchResult,
  BoardCommand,
  BoardCommandBatch,
  ChangeSet,
  CommandError,
  CommandPreconditions,
  CommandResult,
  ContainerResizeCommand,
  ContainerSetCollapsedCommand,
  ContainerSetLayoutCommand,
  EntityCreateCommand,
} from "./types.ts";

interface MutableChangeSet {
  createdEntityIds: EntityId[];
  updatedEntityIds: EntityId[];
  deletedEntityIds: EntityId[];
  pageIds: PageId[];
  documentUpdated: boolean;
}

interface PlacementSuccess {
  readonly ok: true;
  readonly updatedEntityIds: readonly EntityId[];
}

type PlacementResult =
  | PlacementSuccess
  | { readonly ok: false; readonly error: CommandError };

export function applyBoardCommand(
  document: BoardDocument,
  command: BoardCommand,
  options: { readonly dryRun?: boolean } = {},
): CommandResult {
  const batch: BoardCommandBatch = {
    protocolVersion: 1,
    id: `batch:${command.id}`,
    documentId: document.id,
    baseRevision: document.revision,
    dryRun: options.dryRun ?? false,
    commands: [command],
  };
  const batchResult = applyBoardCommandBatch(document, batch);

  if (!batchResult.ok) {
    return batchResult;
  }

  return {
    ok: true,
    document: batchResult.document,
    inverse: batchResult.inverse.commands[0]!,
    changeSet: batchResult.changeSet,
  };
}

export function applyBoardCommandBatch(
  document: BoardDocument,
  batch: BoardCommandBatch,
): BatchResult {
  if (batch.protocolVersion !== 1) {
    return failure(
      "batch.protocol-version",
      "Only protocolVersion 1 is supported.",
    );
  }

  if (batch.documentId !== document.id) {
    return failure(
      "batch.document-id-mismatch",
      `Batch document id "${batch.documentId}" does not match active document "${document.id}".`,
    );
  }

  if (batch.baseRevision !== document.revision) {
    return failure(
      "batch.base-revision-mismatch",
      `Batch baseRevision ${batch.baseRevision} does not match active revision ${document.revision}.`,
    );
  }

  if (batch.commands.length === 0) {
    return failure(
      "batch.empty",
      "Command batch must contain at least one command.",
    );
  }

  let workingDocument = document;
  const inverseCommands: BoardCommand[] = [];
  const aggregateChangeSet = createEmptyChangeSet();

  for (const command of batch.commands) {
    const preconditionError = validatePreconditions(
      workingDocument,
      command.id,
      command.preconditions,
    );
    if (preconditionError) {
      return { ok: false, error: preconditionError };
    }

    const result = executeCommand(workingDocument, command);
    if (!result.ok) {
      return result;
    }

    inverseCommands.unshift(result.inverse);
    mergeChangeSets(aggregateChangeSet, result.changeSet);
    workingDocument = batch.dryRun ? document : result.document;
  }

  const finalDocument = batch.dryRun
    ? document
    : bumpDocumentRevision(workingDocument, batch.commands);
  const validationIssues = validateBoardDocument(finalDocument);

  if (validationIssues.length > 0) {
    const firstIssue = validationIssues[0]!;
    return failure(
      firstIssue.code,
      firstIssue.message,
      undefined,
      firstIssue.path,
    );
  }

  return {
    ok: true,
    document: finalDocument,
    inverse: {
      protocolVersion: 1,
      id: `${batch.id}:inverse`,
      documentId: document.id,
      baseRevision: finalDocument.revision,
      dryRun: false,
      commands: inverseCommands,
      metadata: batch.metadata,
    },
    changeSet: freezeChangeSet(aggregateChangeSet),
  };
}

function executeCommand(
  document: BoardDocument,
  command: BoardCommand,
): CommandResult {
  switch (command.type) {
    case "entity.create":
      return createEntities(document, command);
    case "entity.move":
      return moveEntity(
        document,
        command.payload.entityId,
        command.payload.transform,
        command.id,
      );
    case "entity.delete":
      return deleteEntity(document, command.payload.entityId, command.id);
    case "entity.reparent":
      return reparentEntity(
        document,
        command.payload.entityId,
        command.payload.pageId,
        command.payload.parentId,
        command.payload.index,
        command.payload.transform,
        command.id,
      );
    case "entity.set-text":
      return setText(
        document,
        command.payload.entityId,
        command.payload.text,
        command.id,
      );
    case "container.set-layout":
      return setContainerLayout(document, command);
    case "container.set-collapsed":
      return setContainerCollapsed(document, command);
    case "container.resize":
      return resizeContainer(document, command);
    case "container.apply-layout":
      return applyContainerLayout(
        document,
        command.payload.containerId,
        command.payload.transforms,
        command.id,
      );
    case "asset.upsert-snapshot":
      return upsertAssetSnapshot(document, command.payload.snapshot, command.id);
    case "asset.remove-snapshot":
      return removeAssetSnapshot(
        document,
        command.payload.snapshotHash,
        command.id,
      );
  }
}

function createEntities(
  document: BoardDocument,
  command: EntityCreateCommand,
): CommandResult {
  if (command.payload.entities.length === 0) {
    return failure(
      "command.create-empty",
      "entity.create must include at least one entity.",
      command.id,
    );
  }

  const createdIds: EntityId[] = [];
  const updatedIds = new Set<EntityId>();
  const pageIds = new Set<PageId>();
  const entities = { ...document.entities } as Record<EntityId, BoardEntity>;
  const pages = clonePages(document.pages);
  const placements =
    command.payload.placements ?? derivePlacements(command.payload.entities);
  const rootEntityIds = command.payload.entities
    .filter((entity: BoardEntity) => {
      const placement = placements[entity.id];
      return placement?.parentId === null || !placements[placement.parentId];
    })
    .map((entity: BoardEntity) => entity.id);

  if (rootEntityIds.length !== 1) {
    return failure(
      "command.create-root-count",
      "entity.create must contain exactly one root entity tree.",
      command.id,
    );
  }

  for (const entity of command.payload.entities) {
    if (entities[entity.id]) {
      return failure(
        "command.entity-already-exists",
        `Entity "${entity.id}" already exists.`,
        command.id,
        `/payload/entities/${entity.id}`,
      );
    }

    const placement = placements[entity.id];
    if (!placement) {
      return failure(
        "command.missing-placement",
        `Entity "${entity.id}" is missing placement metadata.`,
        command.id,
      );
    }

    const normalizedEntity = {
      ...entity,
      pageId: placement.pageId,
      parentId: placement.parentId,
    } satisfies BoardEntity;

    entities[entity.id] = normalizedEntity;
    createdIds.push(entity.id);
    pageIds.add(placement.pageId);

    const placementResult = attachEntityToPlacement(
      pages,
      entities,
      entity.id,
      placement,
      command.id,
    );
    if (!placementResult.ok) {
      return placementResult;
    }
    placementResult.updatedEntityIds.forEach((id) => updatedIds.add(id));
  }

  const nextDocument = {
    ...document,
    entities,
    pages,
  } satisfies BoardDocument;

  return {
    ok: true,
    document: nextDocument,
    inverse: {
      id: `${command.id}:inverse`,
      type: "entity.delete",
      payload: {
        entityId: rootEntityIds[0]!,
      },
      metadata: command.metadata,
    },
    changeSet: freezeChangeSet({
      createdEntityIds: createdIds,
      updatedEntityIds: [...updatedIds],
      deletedEntityIds: [],
      pageIds: [...pageIds],
      documentUpdated: createdIds.length > 0 || updatedIds.size > 0,
    }),
  };
}

function moveEntity(
  document: BoardDocument,
  entityId: EntityId,
  transform: Transform,
  commandId: string,
): CommandResult {
  const entity = document.entities[entityId];
  if (!entity) {
    return failure(
      "command.entity-missing",
      `Entity "${entityId}" does not exist.`,
      commandId,
      "/payload/entityId",
    );
  }

  const entities = {
    ...document.entities,
    [entityId]: {
      ...entity,
      transform,
    },
  };

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "entity.move",
      payload: {
        entityId,
        transform: entity.transform,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [entityId],
      deletedEntityIds: [],
      pageIds: [entity.pageId],
      documentUpdated: true,
    }),
  };
}

function upsertAssetSnapshot(
  document: BoardDocument,
  snapshot: SnapshotAsset,
  commandId: string,
): CommandResult {
  const previous = document.assets[snapshot.snapshotHash];
  const assets = {
    ...document.assets,
    [snapshot.snapshotHash]: snapshot,
  };

  return {
    ok: true,
    document: {
      ...document,
      assets,
    },
    inverse: previous
      ? {
          id: `${commandId}:inverse`,
          type: "asset.upsert-snapshot",
          payload: {
            snapshot: previous,
          },
        }
      : {
          id: `${commandId}:inverse`,
          type: "asset.remove-snapshot",
          payload: {
            snapshotHash: snapshot.snapshotHash,
          },
        },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [],
      deletedEntityIds: [],
      pageIds: document.pages.map((page) => page.id),
      documentUpdated: true,
    }),
  };
}

function removeAssetSnapshot(
  document: BoardDocument,
  snapshotHash: string,
  commandId: string,
): CommandResult {
  const snapshot = document.assets[snapshotHash];
  if (!snapshot) {
    return failure(
      "asset.snapshot-missing",
      `Asset snapshot "${snapshotHash}" does not exist.`,
      commandId,
      "/payload/snapshotHash",
    );
  }

  const stillReferenced = Object.values(document.entities).some(
    (entity) =>
      entity.type === "asset" && entity.asset.snapshotHash === snapshotHash,
  );
  if (stillReferenced) {
    return failure(
      "asset.snapshot-in-use",
      `Asset snapshot "${snapshotHash}" is still referenced by an entity.`,
      commandId,
      "/payload/snapshotHash",
    );
  }

  const assets = { ...document.assets };
  delete assets[snapshotHash];

  return {
    ok: true,
    document: {
      ...document,
      assets,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "asset.upsert-snapshot",
      payload: {
        snapshot,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [],
      deletedEntityIds: [],
      pageIds: document.pages.map((page) => page.id),
      documentUpdated: true,
    }),
  };
}

function deleteEntity(
  document: BoardDocument,
  entityId: EntityId,
  commandId: string,
): CommandResult {
  const entity = document.entities[entityId];
  if (!entity) {
    return failure(
      "command.entity-missing",
      `Entity "${entityId}" does not exist.`,
      commandId,
      "/payload/entityId",
    );
  }

  const snapshot = snapshotEntitySubtree(document, entityId);
  const entities = { ...document.entities } as Record<EntityId, BoardEntity>;
  const pages = clonePages(document.pages);
  const deletedIds = new Set<EntityId>();
  const updatedIds = new Set<EntityId>();
  const pageIds = new Set<PageId>();

  for (const snapshotEntity of [...snapshot.entities].reverse()) {
    const placement = snapshot.placements[snapshotEntity.id]!;
    const detachResult = detachEntityFromPlacement(
      pages,
      entities,
      snapshotEntity.id,
      placement,
    );
    if (!detachResult.ok) {
      return detachResult;
    }
    detachResult.updatedEntityIds.forEach((id) => updatedIds.add(id));
    deletedIds.add(snapshotEntity.id);
    pageIds.add(snapshotEntity.pageId);
    delete entities[snapshotEntity.id];
  }

  return {
    ok: true,
    document: {
      ...document,
      entities,
      pages,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "entity.create",
      payload: snapshot,
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [...updatedIds],
      deletedEntityIds: [...deletedIds],
      pageIds: [...pageIds],
      documentUpdated: true,
    }),
  };
}

function reparentEntity(
  document: BoardDocument,
  entityId: EntityId,
  pageId: PageId,
  parentId: EntityId | null,
  index: number,
  transform: Transform | undefined,
  commandId: string,
): CommandResult {
  const entity = document.entities[entityId];
  if (!entity) {
    return failure(
      "command.entity-missing",
      `Entity "${entityId}" does not exist.`,
      commandId,
      "/payload/entityId",
    );
  }

  const currentPlacement = getEntityPlacement(document, entityId);
  if (!currentPlacement) {
    return failure(
      "command.entity-placement-missing",
      `Entity "${entityId}" has no placement.`,
      commandId,
    );
  }

  const entities = { ...document.entities } as Record<EntityId, BoardEntity>;
  const pages = clonePages(document.pages);
  const currentWorldTransform =
    getWorldTransform(document, entityId) ?? entity.transform;
  const detachResult = detachEntityFromPlacement(
    pages,
    entities,
    entityId,
    currentPlacement,
  );
  if (!detachResult.ok) {
    return detachResult;
  }

  const parent = parentId ? entities[parentId] : null;
  const nextTransform =
    transform ??
    (parentId === null ||
    (parent?.type === "container" && parent.layout.mode === "free")
      ? getLocalTransformForWorldPosition(
          { ...document, entities },
          parentId,
          currentWorldTransform,
          entity.transform,
        )
      : entity.transform);

  entities[entityId] = {
    ...entity,
    pageId,
    parentId,
    transform: nextTransform,
  };

  const attachResult = attachEntityToPlacement(
    pages,
    entities,
    entityId,
    { pageId, parentId, index },
    commandId,
  );
  if (!attachResult.ok) {
    return attachResult;
  }

  const updatedIds = new Set<EntityId>([
    ...detachResult.updatedEntityIds,
    ...attachResult.updatedEntityIds,
    entityId,
  ]);

  return {
    ok: true,
    document: {
      ...document,
      entities,
      pages,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "entity.reparent",
      payload: {
        entityId,
        pageId: currentPlacement.pageId,
        parentId: currentPlacement.parentId,
        index: currentPlacement.index,
        transform: entity.transform,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [...updatedIds],
      deletedEntityIds: [],
      pageIds: [currentPlacement.pageId, pageId],
      documentUpdated: true,
    }),
  };
}

function setContainerLayout(
  document: BoardDocument,
  command: ContainerSetLayoutCommand,
): CommandResult {
  const container = requireContainer(
    document,
    command.payload.containerId,
    command.id,
  );
  if (!container.ok) {
    return container;
  }

  const entities = {
    ...document.entities,
    [container.entity.id]: {
      ...container.entity,
      layout: command.payload.layout,
    } satisfies ContainerEntity,
  };

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${command.id}:inverse`,
      type: "container.set-layout",
      payload: {
        containerId: container.entity.id,
        layout: container.entity.layout,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [container.entity.id],
      deletedEntityIds: [],
      pageIds: [container.entity.pageId],
      documentUpdated: true,
    }),
  };
}

function setContainerCollapsed(
  document: BoardDocument,
  command: ContainerSetCollapsedCommand,
): CommandResult {
  const container = requireContainer(
    document,
    command.payload.containerId,
    command.id,
  );
  if (!container.ok) {
    return container;
  }

  const entities = {
    ...document.entities,
    [container.entity.id]: {
      ...container.entity,
      collapsed: command.payload.collapsed,
    } satisfies ContainerEntity,
  };

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${command.id}:inverse`,
      type: "container.set-collapsed",
      payload: {
        containerId: container.entity.id,
        collapsed: container.entity.collapsed,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [
        container.entity.id,
        ...getDescendantIds(document, container.entity.id),
      ],
      deletedEntityIds: [],
      pageIds: [container.entity.pageId],
      documentUpdated: true,
    }),
  };
}

function resizeContainer(
  document: BoardDocument,
  command: ContainerResizeCommand,
): CommandResult {
  const container = requireContainer(
    document,
    command.payload.containerId,
    command.id,
  );
  if (!container.ok) {
    return container;
  }

  const entities = {
    ...document.entities,
    [container.entity.id]: {
      ...container.entity,
      size: command.payload.size,
    } satisfies ContainerEntity,
  };

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${command.id}:inverse`,
      type: "container.resize",
      payload: {
        containerId: container.entity.id,
        size: container.entity.size,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [container.entity.id],
      deletedEntityIds: [],
      pageIds: [container.entity.pageId],
      documentUpdated: true,
    }),
  };
}

function applyContainerLayout(
  document: BoardDocument,
  containerId: EntityId,
  transforms: Readonly<Record<EntityId, Transform>> | undefined,
  commandId: string,
): CommandResult {
  const container = requireContainer(document, containerId, commandId);
  if (!container.ok) {
    return container;
  }

  const proposal =
    transforms ?? proposeContainerLayout(document, container.entity.id);
  const updatedEntries = Object.entries(proposal).filter(
    ([childId, transform]) => {
      const child = document.entities[childId];
      return (
        child &&
        child.parentId === container.entity.id &&
        !transformsEqual(child.transform, transform)
      );
    },
  );

  if (updatedEntries.length === 0) {
    return failure(
      "container.layout-empty",
      `Container "${containerId}" has no layout changes.`,
      commandId,
    );
  }

  const entities = { ...document.entities } as Record<EntityId, BoardEntity>;
  updatedEntries.forEach(([childId, transform]) => {
    const child = entities[childId]!;
    entities[childId] = {
      ...child,
      transform,
    };
  });

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "container.apply-layout",
      payload: {
        containerId: container.entity.id,
        transforms: Object.fromEntries(
          updatedEntries.map(([childId]) => [
            childId,
            document.entities[childId]!.transform,
          ]),
        ),
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: updatedEntries.map(([childId]) => childId),
      deletedEntityIds: [],
      pageIds: [container.entity.pageId],
      documentUpdated: true,
    }),
  };
}

function setText(
  document: BoardDocument,
  entityId: EntityId,
  text: string,
  commandId: string,
): CommandResult {
  const entity = document.entities[entityId];
  if (!entity) {
    return failure(
      "command.entity-missing",
      `Entity "${entityId}" does not exist.`,
      commandId,
      "/payload/entityId",
    );
  }

  if (entity.type !== "text") {
    return failure(
      "command.entity-not-text",
      `Entity "${entityId}" is not a text entity.`,
      commandId,
      "/payload/entityId",
    );
  }

  const entities = {
    ...document.entities,
    [entityId]: {
      ...entity,
      text,
    } satisfies TextEntity,
  };

  return {
    ok: true,
    document: {
      ...document,
      entities,
    },
    inverse: {
      id: `${commandId}:inverse`,
      type: "entity.set-text",
      payload: {
        entityId,
        text: entity.text,
      },
    },
    changeSet: freezeChangeSet({
      createdEntityIds: [],
      updatedEntityIds: [entityId],
      deletedEntityIds: [],
      pageIds: [entity.pageId],
      documentUpdated: true,
    }),
  };
}

function validatePreconditions(
  document: BoardDocument,
  commandId: string,
  preconditions?: CommandPreconditions,
): CommandError | null {
  if (!preconditions) {
    return null;
  }

  for (const entityId of preconditions.entityExists ?? []) {
    if (!document.entities[entityId]) {
      return {
        code: "precondition.entity-missing",
        message: `Precondition failed: entity "${entityId}" must exist.`,
        commandId,
      };
    }
  }

  for (const entityId of preconditions.entityDoesNotExist ?? []) {
    if (document.entities[entityId]) {
      return {
        code: "precondition.entity-exists",
        message: `Precondition failed: entity "${entityId}" must not exist.`,
        commandId,
      };
    }
  }

  for (const [entityId, expectedType] of Object.entries(
    preconditions.entityType ?? {},
  )) {
    const entity = document.entities[entityId];
    if (entity && entity.type !== expectedType) {
      return {
        code: "precondition.entity-type",
        message: `Precondition failed: entity "${entityId}" must be "${expectedType}".`,
        commandId,
      };
    }
  }

  for (const [entityId, expectedParentId] of Object.entries(
    preconditions.parentIs ?? {},
  )) {
    const entity = document.entities[entityId];
    if (entity && entity.parentId !== expectedParentId) {
      return {
        code: "precondition.parent-mismatch",
        message: `Precondition failed: entity "${entityId}" parent must be "${String(expectedParentId)}".`,
        commandId,
      };
    }
  }

  return null;
}

function snapshotEntitySubtree(
  document: BoardDocument,
  entityId: EntityId,
): EntitySnapshot {
  const entity = document.entities[entityId]!;
  const placements: Record<EntityId, EntityPlacement> = {};
  const entities: BoardEntity[] = [];

  collectEntitySnapshot(document, entity, entities, placements);

  return {
    entities,
    placements,
  };
}

function collectEntitySnapshot(
  document: BoardDocument,
  entity: BoardEntity,
  entities: BoardEntity[],
  placements: Record<EntityId, EntityPlacement>,
): void {
  entities.push(entity);
  placements[entity.id] = getEntityPlacement(document, entity.id)!;

  if (entity.type === "container") {
    entity.childIds.forEach((childId: EntityId) => {
      collectEntitySnapshot(
        document,
        document.entities[childId]!,
        entities,
        placements,
      );
    });
  }
}

function getEntityPlacement(
  document: BoardDocument,
  entityId: EntityId,
): EntityPlacement | null {
  const entity = document.entities[entityId];
  if (!entity) {
    return null;
  }

  if (entity.parentId === null) {
    const page = document.pages.find(
      (candidate: BoardPage) => candidate.id === entity.pageId,
    );
    const index = page?.rootEntityIds.indexOf(entityId) ?? -1;
    if (!page || index < 0) {
      return null;
    }
    return {
      pageId: entity.pageId,
      parentId: null,
      index,
    };
  }

  const parent = document.entities[entity.parentId];
  if (!parent || parent.type !== "container") {
    return null;
  }

  const index = parent.childIds.indexOf(entityId);
  if (index < 0) {
    return null;
  }

  return {
    pageId: entity.pageId,
    parentId: entity.parentId,
    index,
  };
}

function derivePlacements(
  entities: readonly BoardEntity[],
): Readonly<Record<EntityId, EntityPlacement>> {
  const placements: Record<EntityId, EntityPlacement> = {};

  entities.forEach((entity) => {
    placements[entity.id] = {
      pageId: entity.pageId,
      parentId: entity.parentId,
      index: Number.MAX_SAFE_INTEGER,
    };
  });

  entities.forEach((entity) => {
    if (entity.type === "container") {
      entity.childIds.forEach((childId: EntityId, index: number) => {
        if (placements[childId]) {
          placements[childId] = {
            ...placements[childId]!,
            parentId: entity.id,
            pageId: entity.pageId,
            index,
          };
        }
      });
    }
  });

  const rootCounters = new Map<PageId, number>();
  entities.forEach((entity) => {
    if (
      placements[entity.id]!.parentId === null &&
      placements[entity.id]!.index === Number.MAX_SAFE_INTEGER
    ) {
      const currentIndex = rootCounters.get(entity.pageId) ?? 0;
      placements[entity.id] = {
        ...placements[entity.id]!,
        index: currentIndex,
      };
      rootCounters.set(entity.pageId, currentIndex + 1);
    }
  });

  return placements;
}

function attachEntityToPlacement(
  pages: BoardPage[],
  entities: Record<EntityId, BoardEntity>,
  entityId: EntityId,
  placement: EntityPlacement,
  commandId: string,
): PlacementResult {
  if (placement.parentId === null) {
    const pageIndex = pages.findIndex((page) => page.id === placement.pageId);
    if (pageIndex < 0) {
      return failure(
        "command.page-missing",
        `Page "${placement.pageId}" does not exist.`,
        commandId,
        "/payload/pageId",
      );
    }

    const page = pages[pageIndex]!;
    const rootEntityIds = [...page.rootEntityIds];
    rootEntityIds.splice(
      clampInsertionIndex(placement.index, rootEntityIds.length),
      0,
      entityId,
    );
    pages[pageIndex] = { ...page, rootEntityIds };
    return { ok: true, updatedEntityIds: [] };
  }

  const parent = entities[placement.parentId];
  if (!parent) {
    return failure(
      "command.parent-missing",
      `Parent "${placement.parentId}" does not exist.`,
      commandId,
      "/payload/parentId",
    );
  }
  if (parent.type !== "container") {
    return failure(
      "command.parent-not-container",
      `Parent "${placement.parentId}" must be a container.`,
      commandId,
      "/payload/parentId",
    );
  }
  if (parent.pageId !== placement.pageId) {
    return failure(
      "command.parent-cross-page",
      `Parent "${placement.parentId}" must be on page "${placement.pageId}".`,
      commandId,
      "/payload/pageId",
    );
  }

  const childIds = [...parent.childIds];
  childIds.splice(
    clampInsertionIndex(placement.index, childIds.length),
    0,
    entityId,
  );
  entities[parent.id] = { ...parent, childIds } satisfies ContainerEntity;

  return { ok: true, updatedEntityIds: [parent.id] };
}

function detachEntityFromPlacement(
  pages: BoardPage[],
  entities: Record<EntityId, BoardEntity>,
  entityId: EntityId,
  placement: EntityPlacement,
): PlacementResult {
  if (placement.parentId === null) {
    const pageIndex = pages.findIndex((page) => page.id === placement.pageId);
    if (pageIndex < 0) {
      return failure(
        "command.page-missing",
        `Page "${placement.pageId}" does not exist.`,
      );
    }
    const page = pages[pageIndex]!;
    pages[pageIndex] = {
      ...page,
      rootEntityIds: page.rootEntityIds.filter(
        (candidate: EntityId) => candidate !== entityId,
      ),
    };
    return { ok: true, updatedEntityIds: [] };
  }

  const parent = entities[placement.parentId];
  if (!parent || parent.type !== "container") {
    return failure(
      "command.parent-missing",
      `Parent "${placement.parentId}" does not exist.`,
    );
  }

  entities[parent.id] = {
    ...parent,
    childIds: parent.childIds.filter(
      (candidate: EntityId) => candidate !== entityId,
    ),
  } satisfies ContainerEntity;

  return { ok: true, updatedEntityIds: [parent.id] };
}

function clonePages(pages: readonly BoardPage[]): BoardPage[] {
  return pages.map((page) => ({
    ...page,
    rootEntityIds: [...page.rootEntityIds],
  }));
}

function bumpDocumentRevision(
  document: BoardDocument,
  commands: readonly BoardCommand[],
): BoardDocument {
  const timestamp = newestTimestamp(commands) ?? document.updatedAt;

  return {
    ...document,
    revision: document.revision + 1,
    updatedAt: timestamp,
  };
}

function newestTimestamp(commands: readonly BoardCommand[]): string | null {
  let newestTimestampValue = Number.NEGATIVE_INFINITY;
  let newestTimestampString: string | null = null;

  commands.forEach((command) => {
    if (!command.metadata?.timestamp) {
      return;
    }

    const value = Date.parse(command.metadata.timestamp);
    if (!Number.isNaN(value) && value > newestTimestampValue) {
      newestTimestampValue = value;
      newestTimestampString = command.metadata.timestamp;
    }
  });

  return newestTimestampString;
}

function createEmptyChangeSet(): MutableChangeSet {
  return {
    createdEntityIds: [],
    updatedEntityIds: [],
    deletedEntityIds: [],
    pageIds: [],
    documentUpdated: false,
  };
}

function mergeChangeSets(target: MutableChangeSet, source: ChangeSet): void {
  const created = new Set([
    ...target.createdEntityIds,
    ...source.createdEntityIds,
  ]);
  const updated = new Set([
    ...target.updatedEntityIds,
    ...source.updatedEntityIds,
  ]);
  const deleted = new Set([
    ...target.deletedEntityIds,
    ...source.deletedEntityIds,
  ]);
  const pageIds = new Set([...target.pageIds, ...source.pageIds]);

  target.createdEntityIds = [...created];
  target.updatedEntityIds = [...updated];
  target.deletedEntityIds = [...deleted];
  target.pageIds = [...pageIds];
  target.documentUpdated = target.documentUpdated || source.documentUpdated;
}

function freezeChangeSet(changeSet: ChangeSet): ChangeSet {
  return {
    createdEntityIds: [...new Set(changeSet.createdEntityIds)],
    updatedEntityIds: [...new Set(changeSet.updatedEntityIds)],
    deletedEntityIds: [...new Set(changeSet.deletedEntityIds)],
    pageIds: [...new Set(changeSet.pageIds)],
    documentUpdated: changeSet.documentUpdated,
  };
}

function clampInsertionIndex(index: number, length: number): number {
  if (!Number.isInteger(index) || index < 0 || index > length) {
    return length;
  }

  return index;
}

function requireContainer(
  document: BoardDocument,
  containerId: EntityId,
  commandId: string,
):
  | { readonly ok: true; readonly entity: ContainerEntity }
  | { readonly ok: false; readonly error: CommandError } {
  const entity = document.entities[containerId];
  if (!entity) {
    return failure(
      "command.entity-missing",
      `Entity "${containerId}" does not exist.`,
      commandId,
      "/payload/containerId",
    );
  }
  if (entity.type !== "container") {
    return failure(
      "command.entity-not-container",
      `Entity "${containerId}" is not a container.`,
      commandId,
      "/payload/containerId",
    );
  }

  return {
    ok: true,
    entity,
  };
}

function transformsEqual(left: Transform, right: Transform): boolean {
  return (
    left.x === right.x &&
    left.y === right.y &&
    left.rotation === right.rotation &&
    left.scaleX === right.scaleX &&
    left.scaleY === right.scaleY
  );
}

function failure(
  code: string,
  message: string,
  commandId?: string,
  path?: string,
): { readonly ok: false; readonly error: CommandError } {
  return {
    ok: false,
    error: {
      code,
      message,
      commandId,
      path,
    },
  };
}
