import type {
  BoardDocument,
  BoardEntity,
  ConnectorEndpoint,
  ContainerEntity,
  EntityId,
  Point,
  Transform,
} from "../document/types.ts";

export interface EntityWorldFrame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function getAncestorIds(
  document: BoardDocument,
  entityId: EntityId,
): readonly EntityId[] {
  const ancestors: EntityId[] = [];
  let current = document.entities[entityId];
  const seen = new Set<EntityId>();

  while (current?.parentId) {
    if (seen.has(current.parentId)) {
      break;
    }
    seen.add(current.parentId);
    ancestors.push(current.parentId);
    current = document.entities[current.parentId];
  }

  return ancestors;
}

export function getDescendantIds(
  document: BoardDocument,
  entityId: EntityId,
): readonly EntityId[] {
  const entity = document.entities[entityId];
  if (!entity || entity.type !== "container") {
    return [];
  }

  const descendants: EntityId[] = [];
  const seen = new Set<EntityId>([entityId]);
  const visit = (container: ContainerEntity): void => {
    container.childIds.forEach((childId) => {
      if (seen.has(childId)) {
        return;
      }
      seen.add(childId);
      descendants.push(childId);
      const child = document.entities[childId];
      if (child?.type === "container") {
        visit(child);
      }
    });
  };

  visit(entity);
  return descendants;
}

export function isDescendantOf(
  document: BoardDocument,
  entityId: EntityId,
  candidateAncestorId: EntityId,
): boolean {
  return getAncestorIds(document, entityId).includes(candidateAncestorId);
}

export function getWorldTransform(
  document: BoardDocument,
  entityId: EntityId,
): Transform | null {
  const entity = document.entities[entityId];
  if (!entity) {
    return null;
  }

  const ancestors = getAncestorIds(document, entityId)
    .map((ancestorId) => document.entities[ancestorId])
    .filter((ancestor): ancestor is BoardEntity => Boolean(ancestor))
    .reverse();

  return [...ancestors, entity].reduce(
    (worldTransform, current) =>
      composeTransforms(worldTransform, current.transform),
    identityTransform(),
  );
}

export function getWorldFrame(
  document: BoardDocument,
  entity: BoardEntity,
): EntityWorldFrame {
  const worldTransform =
    getWorldTransform(document, entity.id) ?? entity.transform;
  const scaledWidth = entity.size.width * worldTransform.scaleX;
  const scaledHeight = entity.size.height * worldTransform.scaleY;

  return {
    x: scaledWidth >= 0 ? worldTransform.x : worldTransform.x + scaledWidth,
    y: scaledHeight >= 0 ? worldTransform.y : worldTransform.y + scaledHeight,
    width: Math.abs(scaledWidth),
    height: Math.abs(scaledHeight),
  };
}

export function resolveConnectorEndpointPoint(
  document: BoardDocument,
  endpoint: ConnectorEndpoint,
): Point {
  if (endpoint.kind === "point") {
    return {
      x: endpoint.x,
      y: endpoint.y,
    };
  }

  const target = resolveCollapsedEndpointProxy(document, endpoint.entityId);
  if (!target || target.type === "connector") {
    return { x: 0, y: 0 };
  }

  const frame = getWorldFrame(document, target);
  const left = frame.x;
  const top = frame.y;
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const centerX = frame.x + frame.width / 2;
  const centerY = frame.y + frame.height / 2;

  switch (endpoint.anchor) {
    case "top":
      return { x: centerX, y: top };
    case "right":
      return { x: right, y: centerY };
    case "bottom":
      return { x: centerX, y: bottom };
    case "left":
      return { x: left, y: centerY };
    case "center":
    case "auto":
    default:
      return { x: centerX, y: centerY };
  }
}

export function getLocalTransformForWorldPosition(
  document: BoardDocument,
  parentId: EntityId | null,
  worldPosition: Point,
  currentTransform: Transform,
): Transform {
  if (!parentId) {
    return {
      ...currentTransform,
      x: worldPosition.x,
      y: worldPosition.y,
    };
  }

  const parentWorldTransform = getWorldTransform(document, parentId);
  if (!parentWorldTransform) {
    return currentTransform;
  }

  return {
    ...currentTransform,
    x: (worldPosition.x - parentWorldTransform.x) / parentWorldTransform.scaleX,
    y: (worldPosition.y - parentWorldTransform.y) / parentWorldTransform.scaleY,
  };
}

export function composeTransforms(
  parent: Transform,
  child: Transform,
): Transform {
  return {
    x: parent.x + child.x * parent.scaleX,
    y: parent.y + child.y * parent.scaleY,
    rotation: parent.rotation + child.rotation,
    scaleX: parent.scaleX * child.scaleX,
    scaleY: parent.scaleY * child.scaleY,
  };
}

function identityTransform(): Transform {
  return {
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
  };
}

function resolveCollapsedEndpointProxy(
  document: BoardDocument,
  entityId: EntityId,
): BoardEntity | null {
  const entity = document.entities[entityId];
  if (!entity) {
    return null;
  }

  const collapsedAncestorId = getAncestorIds(document, entityId).find(
    (ancestorId) => {
      const ancestor = document.entities[ancestorId];
      return ancestor?.type === "container" && ancestor.collapsed;
    },
  );

  return collapsedAncestorId
    ? (document.entities[collapsedAncestorId] ?? entity)
    : entity;
}
