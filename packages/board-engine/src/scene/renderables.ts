import type { BoardDocument, BoardEntity } from "../document/types.ts";

export function getRenderableEntities(document: BoardDocument): BoardEntity[] {
  const page = document.pages[0];
  if (!page) {
    return [];
  }

  const renderables: BoardEntity[] = [];

  const visit = (entityId: string): void => {
    const entity = document.entities[entityId];
    if (!entity) {
      return;
    }

    renderables.push(entity);
    if (entity.type === "container" && !entity.collapsed) {
      entity.childIds.forEach(visit);
    }
  };

  page.rootEntityIds.forEach(visit);
  return renderables;
}
