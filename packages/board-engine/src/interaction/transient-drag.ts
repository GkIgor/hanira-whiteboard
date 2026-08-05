import type { BoardDocument, BoardEntity, Point, Transform } from "../document/types.ts";

export interface EntityDragState {
  readonly mode: "dragging-entity";
  readonly pointerId: number;
  readonly entityId: string;
  readonly startWorldPoint: Point;
  readonly originTransform: Transform;
  readonly previewTransform: Transform;
}

export function startEntityDrag(
  document: BoardDocument,
  entity: Exclude<BoardEntity, Extract<BoardEntity, { type: "connector" }>>,
  pointerId: number,
  startWorldPoint: Point,
): EntityDragState {
  return {
    mode: "dragging-entity",
    pointerId,
    entityId: entity.id,
    startWorldPoint,
    originTransform: entity.transform,
    previewTransform: entity.transform,
  };
}

export function updateEntityDrag(
  drag: EntityDragState,
  currentWorldPoint: Point,
): EntityDragState {
  const deltaX = currentWorldPoint.x - drag.startWorldPoint.x;
  const deltaY = currentWorldPoint.y - drag.startWorldPoint.y;

  return {
    ...drag,
    previewTransform: {
      ...drag.originTransform,
      x: drag.originTransform.x + deltaX,
      y: drag.originTransform.y + deltaY,
    },
  };
}

export function hasEntityDragMoved(drag: EntityDragState): boolean {
  return (
    drag.previewTransform.x !== drag.originTransform.x ||
    drag.previewTransform.y !== drag.originTransform.y ||
    drag.previewTransform.rotation !== drag.originTransform.rotation ||
    drag.previewTransform.scaleX !== drag.originTransform.scaleX ||
    drag.previewTransform.scaleY !== drag.originTransform.scaleY
  );
}

export function buildEntityDragPreviewMap(
  drag: EntityDragState | null,
): Readonly<Record<string, Transform>> {
  if (!drag) {
    return {};
  }

  return {
    [drag.entityId]: drag.previewTransform,
  };
}
