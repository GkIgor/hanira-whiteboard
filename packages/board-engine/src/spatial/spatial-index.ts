import type { BoardDocument, BoardEntity, Point } from "../document/types.ts";
import { getWorldFrame } from "../geometry/hierarchy.ts";
import { routeBounds, routeConnector } from "../routing/connector-routing.ts";
import { getRenderableEntities } from "../scene/renderables.ts";

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface SpatialEntityEntry {
  readonly entityId: string;
  readonly entityType: BoardEntity["type"];
  readonly pageId: string;
  readonly bounds: Bounds;
  readonly renderOrder: number;
}

export interface SpatialIndexQuery {
  readonly pageId?: string;
  readonly bounds: Bounds;
}

export interface SpatialIndex {
  query(query: SpatialIndexQuery): readonly SpatialEntityEntry[];
}

interface SpatialLeafNode {
  readonly kind: "leaf";
  readonly bounds: Bounds;
  readonly entries: readonly SpatialEntityEntry[];
}

interface SpatialBranchNode {
  readonly kind: "branch";
  readonly bounds: Bounds;
  readonly children: readonly SpatialNode[];
}

type SpatialNode = SpatialLeafNode | SpatialBranchNode;

const MAX_ENTRIES_PER_NODE = 16;
const MAX_DEPTH = 8;

export function buildSpatialIndex(document: BoardDocument): SpatialIndex {
  const entries = collectSpatialEntries(document);
  if (entries.length === 0) {
    return {
      query: () => [],
    };
  }

  const rootBounds = unionBounds(entries.map((entry) => entry.bounds));
  const root = buildNode(entries, expandBounds(rootBounds, 1), 0);

  return {
    query(query: SpatialIndexQuery): readonly SpatialEntityEntry[] {
      const matches: SpatialEntityEntry[] = [];
      queryNode(root, query, matches);
      matches.sort((left, right) => left.renderOrder - right.renderOrder);
      return matches;
    },
  };
}

export function pointBounds(point: Point, padding = 0): Bounds {
  return {
    minX: point.x - padding,
    minY: point.y - padding,
    maxX: point.x + padding,
    maxY: point.y + padding,
  };
}

export function boundsIntersects(left: Bounds, right: Bounds): boolean {
  return !(
    left.maxX < right.minX ||
    left.minX > right.maxX ||
    left.maxY < right.minY ||
    left.minY > right.maxY
  );
}

function queryNode(
  node: SpatialNode,
  query: SpatialIndexQuery,
  matches: SpatialEntityEntry[],
): void {
  if (!boundsIntersects(node.bounds, query.bounds)) {
    return;
  }

  if (node.kind === "leaf") {
    node.entries.forEach((entry) => {
      if (query.pageId && entry.pageId !== query.pageId) {
        return;
      }
      if (boundsIntersects(entry.bounds, query.bounds)) {
        matches.push(entry);
      }
    });
    return;
  }

  node.children.forEach((child) => queryNode(child, query, matches));
}

function buildNode(
  entries: readonly SpatialEntityEntry[],
  bounds: Bounds,
  depth: number,
): SpatialNode {
  if (entries.length <= MAX_ENTRIES_PER_NODE || depth >= MAX_DEPTH) {
    return {
      kind: "leaf",
      bounds,
      entries,
    };
  }

  const midX = (bounds.minX + bounds.maxX) / 2;
  const midY = (bounds.minY + bounds.maxY) / 2;
  const quadrants: Bounds[] = [
    { minX: bounds.minX, minY: bounds.minY, maxX: midX, maxY: midY },
    { minX: midX, minY: bounds.minY, maxX: bounds.maxX, maxY: midY },
    { minX: bounds.minX, minY: midY, maxX: midX, maxY: bounds.maxY },
    { minX: midX, minY: midY, maxX: bounds.maxX, maxY: bounds.maxY },
  ];

  const bucketedEntries = quadrants.map((quadrant) =>
    entries.filter((entry) => containsBounds(quadrant, entry.bounds)),
  );
  const assignedIds = new Set(
    bucketedEntries.flat().map((entry) => entry.entityId),
  );
  const spillEntries = entries.filter(
    (entry) => !assignedIds.has(entry.entityId),
  );

  if (spillEntries.length === entries.length) {
    return {
      kind: "leaf",
      bounds,
      entries,
    };
  }

  const children: SpatialNode[] = [];
  quadrants.forEach((quadrant, index) => {
    const quadrantEntries = bucketedEntries[index]!;
    if (quadrantEntries.length > 0) {
      children.push(buildNode(quadrantEntries, quadrant, depth + 1));
    }
  });

  if (spillEntries.length > 0) {
    children.push({
      kind: "leaf",
      bounds,
      entries: spillEntries,
    });
  }

  return {
    kind: "branch",
    bounds,
    children,
  };
}

function collectSpatialEntries(document: BoardDocument): SpatialEntityEntry[] {
  const renderables = getRenderableEntities(document);

  return renderables
    .filter((entity) => entity.visible)
    .map((entity, renderOrder) => ({
      entityId: entity.id,
      entityType: entity.type,
      pageId: entity.pageId,
      bounds: getEntitySpatialBounds(document, entity),
      renderOrder,
    }));
}

export function getEntitySpatialBounds(
  document: BoardDocument,
  entity: BoardEntity,
): Bounds {
  if (entity.type === "connector") {
    return routeBounds(routeConnector(document, entity));
  }

  const frame = getWorldFrame(document, entity);
  return {
    minX: frame.x,
    minY: frame.y,
    maxX: frame.x + frame.width,
    maxY: frame.y + frame.height,
  };
}

export function unionBounds(boundsList: readonly Bounds[]): Bounds {
  return boundsList.reduce(
    (accumulator, bounds) => ({
      minX: Math.min(accumulator.minX, bounds.minX),
      minY: Math.min(accumulator.minY, bounds.minY),
      maxX: Math.max(accumulator.maxX, bounds.maxX),
      maxY: Math.max(accumulator.maxY, bounds.maxY),
    }),
    {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    },
  );
}

function expandBounds(bounds: Bounds, padding: number): Bounds {
  return {
    minX: bounds.minX - padding,
    minY: bounds.minY - padding,
    maxX: bounds.maxX + padding,
    maxY: bounds.maxY + padding,
  };
}

function containsBounds(container: Bounds, candidate: Bounds): boolean {
  return (
    candidate.minX >= container.minX &&
    candidate.maxX <= container.maxX &&
    candidate.minY >= container.minY &&
    candidate.maxY <= container.maxY
  );
}
