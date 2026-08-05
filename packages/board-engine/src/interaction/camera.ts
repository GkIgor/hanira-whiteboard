import type { Point, Viewport } from "../document/types.ts";
import type { Bounds } from "../spatial/spatial-index.ts";

export interface CameraState {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export function createCameraState(
  overrides: Partial<CameraState> = {},
): CameraState {
  return {
    x: overrides.x ?? 420,
    y: overrides.y ?? 240,
    zoom: overrides.zoom ?? 1,
  };
}

export function worldToScreen(
  worldPoint: Point,
  camera: CameraState,
  viewport: Viewport,
): Point {
  return {
    x: (worldPoint.x - camera.x) * camera.zoom + viewport.width / 2,
    y: (worldPoint.y - camera.y) * camera.zoom + viewport.height / 2,
  };
}

export function screenToWorld(
  screenPoint: Point,
  camera: CameraState,
  viewport: Viewport,
): Point {
  return {
    x: (screenPoint.x - viewport.width / 2) / camera.zoom + camera.x,
    y: (screenPoint.y - viewport.height / 2) / camera.zoom + camera.y,
  };
}

export function zoomCameraAtScreenPoint(
  camera: CameraState,
  viewport: Viewport,
  screenPoint: Point,
  zoomFactor: number,
): CameraState {
  const nextZoom = clamp(camera.zoom * zoomFactor, 0.45, 2.4);
  const worldAnchor = screenToWorld(screenPoint, camera, viewport);

  return {
    x: worldAnchor.x - (screenPoint.x - viewport.width / 2) / nextZoom,
    y: worldAnchor.y - (screenPoint.y - viewport.height / 2) / nextZoom,
    zoom: nextZoom,
  };
}

export function panCamera(
  startCamera: CameraState,
  startScreenPoint: Point,
  currentScreenPoint: Point,
): CameraState {
  const deltaX = (currentScreenPoint.x - startScreenPoint.x) / startCamera.zoom;
  const deltaY = (currentScreenPoint.y - startScreenPoint.y) / startCamera.zoom;

  return {
    ...startCamera,
    x: startCamera.x - deltaX,
    y: startCamera.y - deltaY,
  };
}

export function fitCameraToBounds(
  bounds: Bounds,
  viewport: Viewport,
  padding = 96,
): CameraState {
  const width = Math.max(1, bounds.maxX - bounds.minX);
  const height = Math.max(1, bounds.maxY - bounds.minY);
  const availableWidth = Math.max(1, viewport.width - padding * 2);
  const availableHeight = Math.max(1, viewport.height - padding * 2);
  const zoom = clamp(Math.min(availableWidth / width, availableHeight / height), 0.45, 2.4);

  return {
    x: bounds.minX + width / 2,
    y: bounds.minY + height / 2,
    zoom,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
