import type {
  BoardDocument,
  BoardEntity,
  ConnectorEntity,
  EntityId,
  Point,
} from "../document/types.ts";
import {
  getWorldFrame,
  resolveConnectorEndpointPoint,
} from "../geometry/hierarchy.ts";
import type { Bounds } from "../spatial/spatial-index.ts";

export interface ConnectorRouteSegment {
  readonly start: Point;
  readonly end: Point;
}

export interface ConnectorRoute {
  readonly points: readonly Point[];
  readonly segments: readonly ConnectorRouteSegment[];
  readonly labelPoint: Point;
}

export interface RoutingObstacle {
  readonly entityId: EntityId;
  readonly bounds: Bounds;
}

export interface ConnectorRouterStrategy {
  route(document: BoardDocument, connector: ConnectorEntity): ConnectorRoute;
}

const ORTHOGONAL_CLEARANCE = 32;

export const defaultConnectorRouter: ConnectorRouterStrategy = {
  route(document: BoardDocument, connector: ConnectorEntity): ConnectorRoute {
    return routeConnector(document, connector);
  },
};

export function routeConnector(
  document: BoardDocument,
  connector: ConnectorEntity,
): ConnectorRoute {
  const start = resolveConnectorEndpointPoint(document, connector.from);
  const end = resolveConnectorEndpointPoint(document, connector.to);
  const points =
    connector.routing.mode === "orthogonal"
      ? routeOrthogonalConnector(document, connector, start, end)
      : [start, end];

  return routeFromPoints(points);
}

export function collectRoutingObstacles(
  document: BoardDocument,
  connector: ConnectorEntity,
): readonly RoutingObstacle[] {
  const endpointEntityIds = new Set<EntityId>();
  if (connector.from.kind === "entity") {
    endpointEntityIds.add(connector.from.entityId);
  }
  if (connector.to.kind === "entity") {
    endpointEntityIds.add(connector.to.entityId);
  }

  return Object.values(document.entities)
    .filter((entity): entity is BoardEntity => {
      return (
        entity.visible &&
        entity.type !== "connector" &&
        !endpointEntityIds.has(entity.id)
      );
    })
    .map((entity) => ({
      entityId: entity.id,
      bounds: frameToBounds(getWorldFrame(document, entity)),
    }));
}

export function routeFromPoints(points: readonly Point[]): ConnectorRoute {
  const normalizedPoints =
    points.length >= 2
      ? points
      : [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ];
  const segments = normalizedPoints.slice(0, -1).map((point, index) => ({
    start: point,
    end: normalizedPoints[index + 1]!,
  }));

  return {
    points: normalizedPoints,
    segments,
    labelPoint: pointAtRouteRatio(normalizedPoints, 0.5),
  };
}

export function routeBounds(route: ConnectorRoute): Bounds {
  return route.points.reduce(
    (bounds, point) => ({
      minX: Math.min(bounds.minX, point.x),
      minY: Math.min(bounds.minY, point.y),
      maxX: Math.max(bounds.maxX, point.x),
      maxY: Math.max(bounds.maxY, point.y),
    }),
    {
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    },
  );
}

export function distanceToRoute(point: Point, route: ConnectorRoute): number {
  return Math.min(
    ...route.segments.map((segment) =>
      distanceToSegment(point, segment.start, segment.end),
    ),
  );
}

function routeOrthogonalConnector(
  document: BoardDocument,
  connector: ConnectorEntity,
  start: Point,
  end: Point,
): readonly Point[] {
  if (connector.routing.waypoints.length > 0) {
    return [start, ...connector.routing.waypoints, end];
  }

  const horizontalFirst = [
    start,
    { x: (start.x + end.x) / 2, y: start.y },
    { x: (start.x + end.x) / 2, y: end.y },
    end,
  ];
  const verticalFirst = [
    start,
    { x: start.x, y: (start.y + end.y) / 2 },
    { x: end.x, y: (start.y + end.y) / 2 },
    end,
  ];
  const obstacles = collectRoutingObstacles(document, connector);

  if (!routeIntersectsObstacles(horizontalFirst, obstacles)) {
    return horizontalFirst;
  }
  if (!routeIntersectsObstacles(verticalFirst, obstacles)) {
    return verticalFirst;
  }

  const obstacleTop = Math.min(
    ...obstacles.map((obstacle) => obstacle.bounds.minY),
    start.y,
    end.y,
  );
  const offsetY = obstacleTop - ORTHOGONAL_CLEARANCE;
  return [start, { x: start.x, y: offsetY }, { x: end.x, y: offsetY }, end];
}

function routeIntersectsObstacles(
  points: readonly Point[],
  obstacles: readonly RoutingObstacle[],
): boolean {
  const route = routeFromPoints(points);
  return route.segments.some((segment) =>
    obstacles.some((obstacle) =>
      segmentIntersectsBounds(segment, obstacle.bounds),
    ),
  );
}

function segmentIntersectsBounds(
  segment: ConnectorRouteSegment,
  bounds: Bounds,
): boolean {
  if (segment.start.x === segment.end.x) {
    const x = segment.start.x;
    return (
      x >= bounds.minX &&
      x <= bounds.maxX &&
      rangesOverlap(segment.start.y, segment.end.y, bounds.minY, bounds.maxY)
    );
  }

  if (segment.start.y === segment.end.y) {
    const y = segment.start.y;
    return (
      y >= bounds.minY &&
      y <= bounds.maxY &&
      rangesOverlap(segment.start.x, segment.end.x, bounds.minX, bounds.maxX)
    );
  }

  return false;
}

function rangesOverlap(
  start: number,
  end: number,
  min: number,
  max: number,
): boolean {
  return (
    Math.max(Math.min(start, end), min) <= Math.min(Math.max(start, end), max)
  );
}

function pointAtRouteRatio(points: readonly Point[], ratio: number): Point {
  const segments = points.slice(0, -1).map((point, index) => ({
    start: point,
    end: points[index + 1]!,
  }));
  const lengths = segments.map((segment) =>
    Math.hypot(
      segment.end.x - segment.start.x,
      segment.end.y - segment.start.y,
    ),
  );
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  if (totalLength === 0) {
    return points[0] ?? { x: 0, y: 0 };
  }

  let remaining = totalLength * ratio;
  for (let index = 0; index < segments.length; index += 1) {
    const length = lengths[index]!;
    if (remaining <= length) {
      const segment = segments[index]!;
      const segmentRatio = length === 0 ? 0 : remaining / length;
      return {
        x: segment.start.x + (segment.end.x - segment.start.x) * segmentRatio,
        y: segment.start.y + (segment.end.y - segment.start.y) * segmentRatio,
      };
    }
    remaining -= length;
  }

  return points.at(-1) ?? { x: 0, y: 0 };
}

function distanceToSegment(point: Point, start: Point, end: Point): number {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;

  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const projection = Math.min(
    1,
    Math.max(
      0,
      ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) /
        lengthSquared,
    ),
  );
  const closestX = start.x + projection * deltaX;
  const closestY = start.y + projection * deltaY;

  return Math.hypot(point.x - closestX, point.y - closestY);
}

function frameToBounds(frame: {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}): Bounds {
  return {
    minX: frame.x,
    minY: frame.y,
    maxX: frame.x + frame.width,
    maxY: frame.y + frame.height,
  };
}
