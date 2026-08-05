import type { BoardDocument, BoardEntity, Point } from "../document/types.ts";
import {
  getWorldFrame,
  resolveConnectorEndpointPoint,
} from "../geometry/hierarchy.ts";
import type { CameraState } from "../interaction/camera.ts";
import {
  distanceToRoute,
  routeConnector,
} from "../routing/connector-routing.ts";
import type { SpatialIndex } from "../spatial/spatial-index.ts";
import { pointBounds } from "../spatial/spatial-index.ts";

export function hitTestDocument(
  document: BoardDocument,
  worldPoint: Point,
  camera: CameraState,
  spatialIndex: SpatialIndex,
): BoardEntity | null {
  const candidates = spatialIndex.query({
    pageId: document.pages[0]?.id,
    bounds: pointBounds(worldPoint, 10 / camera.zoom),
  });

  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const entry = candidates[index]!;
    const entity = document.entities[entry.entityId];
    if (!entity) {
      continue;
    }

    if (!entity.visible) {
      continue;
    }

    if (entity.type === "connector") {
      if (
        distanceToRoute(worldPoint, routeConnector(document, entity)) <=
        10 / camera.zoom
      ) {
        return entity;
      }
      continue;
    }

    const frame = getWorldFrame(document, entity);
    const withinX =
      worldPoint.x >= frame.x && worldPoint.x <= frame.x + frame.width;
    const withinY =
      worldPoint.y >= frame.y && worldPoint.y <= frame.y + frame.height;

    if (withinX && withinY) {
      return entity;
    }
  }

  return null;
}

export function resolveConnectorEndpoint(
  document: BoardDocument,
  endpoint: Extract<BoardEntity, { type: "connector" }>["from"],
): Point {
  return resolveConnectorEndpointPoint(document, endpoint);
}
