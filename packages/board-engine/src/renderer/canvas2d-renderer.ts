import type {
  BoardDocument,
  BoardEntity,
  Point,
  Viewport,
} from "../document/types.ts";
import { composeTransforms, getWorldTransform } from "../geometry/hierarchy.ts";
import type { CameraState } from "../interaction/camera.ts";
import { worldToScreen } from "../interaction/camera.ts";
import type { SpatialIndex } from "../spatial/spatial-index.ts";
import { getRenderableEntities } from "../scene/renderables.ts";
import { routeConnector } from "../routing/connector-routing.ts";
import type { MarqueeSelectionState } from "../selection/marquee.ts";

export interface Canvas2DRenderState {
  readonly document: BoardDocument;
  readonly camera: CameraState;
  readonly viewport: Viewport;
  readonly selectedIds: readonly string[];
  readonly previewTransforms?: Readonly<
    Record<string, BoardEntity["transform"]>
  >;
  readonly spatialIndex?: SpatialIndex;
  readonly marqueeSelection?: MarqueeSelectionState | null;
}

export function renderCanvas2D(
  context: CanvasRenderingContext2D,
  state: Canvas2DRenderState,
): void {
  const { viewport } = state;
  const dpr = viewport.devicePixelRatio;

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, viewport.width, viewport.height);
  context.fillStyle = "#07111f";
  context.fillRect(0, 0, viewport.width, viewport.height);

  renderGrid(context, state);
  renderEntities(context, state);
  renderMarquee(context, state);
  renderChrome(context);
}

function renderGrid(
  context: CanvasRenderingContext2D,
  state: Canvas2DRenderState,
): void {
  const { camera, viewport } = state;
  const step = 80;
  const visibleWorldTopLeft = {
    x: (0 - viewport.width / 2) / camera.zoom + camera.x,
    y: (0 - viewport.height / 2) / camera.zoom + camera.y,
  };
  const visibleWorldBottomRight = {
    x: (viewport.width - viewport.width / 2) / camera.zoom + camera.x,
    y: (viewport.height - viewport.height / 2) / camera.zoom + camera.y,
  };
  const startX = Math.floor(visibleWorldTopLeft.x / step) * step;
  const endX = Math.ceil(visibleWorldBottomRight.x / step) * step;
  const startY = Math.floor(visibleWorldTopLeft.y / step) * step;
  const endY = Math.ceil(visibleWorldBottomRight.y / step) * step;

  context.save();
  context.strokeStyle = "rgba(148, 163, 184, 0.12)";
  context.lineWidth = 1;

  for (let worldX = startX; worldX <= endX; worldX += step) {
    const screenX = worldToScreen({ x: worldX, y: 0 }, camera, viewport).x;
    context.beginPath();
    context.moveTo(screenX, 0);
    context.lineTo(screenX, viewport.height);
    context.stroke();
  }

  for (let worldY = startY; worldY <= endY; worldY += step) {
    const screenY = worldToScreen({ x: 0, y: worldY }, camera, viewport).y;
    context.beginPath();
    context.moveTo(0, screenY);
    context.lineTo(viewport.width, screenY);
    context.stroke();
  }

  context.restore();
}

function renderEntities(
  context: CanvasRenderingContext2D,
  state: Canvas2DRenderState,
): void {
  const { document, camera, viewport, selectedIds, previewTransforms } = state;
  const renderables = state.spatialIndex
    ? state.spatialIndex
        .query({
          pageId: document.pages[0]?.id,
          bounds: {
            minX: (0 - viewport.width / 2) / camera.zoom + camera.x,
            minY: (0 - viewport.height / 2) / camera.zoom + camera.y,
            maxX:
              (viewport.width - viewport.width / 2) / camera.zoom + camera.x,
            maxY:
              (viewport.height - viewport.height / 2) / camera.zoom + camera.y,
          },
        })
        .map((entry) => document.entities[entry.entityId])
        .filter((entity): entity is BoardEntity => Boolean(entity))
    : getRenderableEntities(document);

  renderables.forEach((entity) => {
    if (!entity.visible) {
      return;
    }

    if (entity.type === "connector") {
      renderConnector(context, document, entity, camera, viewport);
      return;
    }

    const transform = previewTransforms?.[entity.id] ?? entity.transform;
    const worldTransform = previewTransforms?.[entity.id]
      ? composeTransforms(
          entity.parentId
            ? (getWorldTransform(document, entity.parentId) ?? entity.transform)
            : { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
          transform,
        )
      : (getWorldTransform(document, entity.id) ?? transform);
    const scaledWidth = entity.size.width * worldTransform.scaleX;
    const scaledHeight = entity.size.height * worldTransform.scaleY;
    const topLeft = worldToScreen(
      {
        x: scaledWidth >= 0 ? worldTransform.x : worldTransform.x + scaledWidth,
        y:
          scaledHeight >= 0
            ? worldTransform.y
            : worldTransform.y + scaledHeight,
      },
      camera,
      viewport,
    );
    const width = Math.abs(scaledWidth) * camera.zoom;
    const height = Math.abs(scaledHeight) * camera.zoom;

    if (entity.type === "container") {
      context.save();
      context.fillStyle = "rgba(15, 23, 42, 0.72)";
      context.strokeStyle = "rgba(251, 191, 36, 0.7)";
      context.lineWidth = 2;
      roundRect(context, topLeft.x, topLeft.y, width, height, 22);
      context.fill();
      context.stroke();
      context.fillStyle = "#f8fafc";
      context.font = "600 14px 'IBM Plex Sans'";
      context.fillText(
        entity.name ?? "Container",
        topLeft.x + 20,
        topLeft.y + 28,
      );
      context.restore();
    }

    if (entity.type === "shape") {
      context.save();
      context.fillStyle =
        entity.shape === "ellipse"
          ? "rgba(14, 165, 233, 0.55)"
          : "rgba(59, 130, 246, 0.28)";
      context.strokeStyle = "rgba(191, 219, 254, 0.92)";
      context.lineWidth = 2;

      if (entity.shape === "ellipse") {
        context.beginPath();
        context.ellipse(
          topLeft.x + width / 2,
          topLeft.y + height / 2,
          width / 2,
          height / 2,
          0,
          0,
          Math.PI * 2,
        );
        context.fill();
        context.stroke();
      } else {
        roundRect(context, topLeft.x, topLeft.y, width, height, 18);
        context.fill();
        context.stroke();
      }

      if (entity.name) {
        context.fillStyle = "#f8fafc";
        context.font = "600 13px 'IBM Plex Sans'";
        context.fillText(
          entity.name,
          topLeft.x + 16,
          topLeft.y + height / 2 + 4,
        );
      }
      context.restore();
    }

    if (entity.type === "text") {
      context.save();
      context.fillStyle = "rgba(249, 115, 22, 0.18)";
      context.strokeStyle = "rgba(251, 191, 36, 0.5)";
      context.lineWidth = 1.5;
      roundRect(context, topLeft.x, topLeft.y, width, height, 14);
      context.fill();
      context.stroke();
      context.fillStyle = "#f8fafc";
      context.font = "500 13px 'IBM Plex Sans'";
      context.fillText(entity.text, topLeft.x + 14, topLeft.y + 24);
      context.restore();
    }

    if (entity.type === "asset") {
      context.save();
      context.fillStyle = "rgba(20, 184, 166, 0.22)";
      context.strokeStyle = "rgba(153, 246, 228, 0.84)";
      context.lineWidth = 2;
      roundRect(context, topLeft.x, topLeft.y, width, height, 18);
      context.fill();
      context.stroke();
      context.fillStyle = "#ccfbf1";
      context.font = "600 12px 'IBM Plex Sans'";
      context.fillText(entity.name ?? "Asset", topLeft.x + 14, topLeft.y + 24);
      context.font = "500 10px 'IBM Plex Sans'";
      context.fillText("snapshot", topLeft.x + 14, topLeft.y + height - 16);
      context.restore();
    }

    if (selectedIds.includes(entity.id)) {
      context.save();
      context.strokeStyle = "#f59e0b";
      context.lineWidth = 2;
      roundRect(
        context,
        topLeft.x - 4,
        topLeft.y - 4,
        width + 8,
        height + 8,
        20,
      );
      context.stroke();
      context.restore();
    }
  });
}

function renderConnector(
  context: CanvasRenderingContext2D,
  document: BoardDocument,
  entity: Extract<BoardEntity, { type: "connector" }>,
  camera: CameraState,
  viewport: Viewport,
): void {
  const route = routeConnector(document, entity);
  const firstPoint = route.points[0];
  if (!firstPoint) {
    return;
  }
  const screenStart = worldToScreen(firstPoint, camera, viewport);

  context.save();
  context.strokeStyle = "rgba(248, 250, 252, 0.75)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(screenStart.x, screenStart.y);
  route.points.slice(1).forEach((point) => {
    const screenPoint = worldToScreen(point, camera, viewport);
    context.lineTo(screenPoint.x, screenPoint.y);
  });
  context.stroke();

  if (entity.label) {
    const labelPoint = worldToScreen(route.labelPoint, camera, viewport);
    context.fillStyle = "#e2e8f0";
    context.font = "500 12px 'IBM Plex Sans'";
    context.fillText(entity.label, labelPoint.x + 8, labelPoint.y - 8);
  }

  context.restore();
}

function renderChrome(context: CanvasRenderingContext2D): void {
  context.save();
  context.fillStyle = "rgba(2, 6, 23, 0.64)";
  roundRect(context, 18, 18, 248, 68, 18);
  context.fill();
  context.fillStyle = "#f8fafc";
  context.font = "600 13px 'IBM Plex Sans'";
  context.fillText("Wheel: zoom", 34, 42);
  context.fillText("Middle mouse: pan", 34, 64);
  context.restore();
}

function renderMarquee(
  context: CanvasRenderingContext2D,
  state: Canvas2DRenderState,
): void {
  const marquee = state.marqueeSelection;
  if (!marquee) {
    return;
  }

  const topLeft = worldToScreen(
    {
      x: Math.min(marquee.startWorldPoint.x, marquee.currentWorldPoint.x),
      y: Math.min(marquee.startWorldPoint.y, marquee.currentWorldPoint.y),
    },
    state.camera,
    state.viewport,
  );
  const bottomRight = worldToScreen(
    {
      x: Math.max(marquee.startWorldPoint.x, marquee.currentWorldPoint.x),
      y: Math.max(marquee.startWorldPoint.y, marquee.currentWorldPoint.y),
    },
    state.camera,
    state.viewport,
  );
  const width = bottomRight.x - topLeft.x;
  const height = bottomRight.y - topLeft.y;

  context.save();
  context.fillStyle = "rgba(14, 165, 233, 0.12)";
  context.strokeStyle = "rgba(56, 189, 248, 0.8)";
  context.lineWidth = 1.5;
  context.setLineDash([8, 6]);
  context.fillRect(topLeft.x, topLeft.y, width, height);
  context.strokeRect(topLeft.x, topLeft.y, width, height);
  context.restore();
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}
