import type { BoardDocument, BoardPage } from "./types.ts";

const DEFAULT_TIMESTAMP = "1970-01-01T00:00:00.000Z";

export function createDefaultPage(): BoardPage {
  return {
    id: "page-main",
    name: "Page 1",
    rootEntityIds: [],
    background: {
      type: "solid",
      color: "#0f172a",
    },
  };
}

export function createEmptyBoardDocument(
  overrides: Partial<BoardDocument> = {},
): BoardDocument {
  const createdAt = overrides.createdAt ?? DEFAULT_TIMESTAMP;

  return {
    schemaVersion: 1,
    id: overrides.id ?? "board-untitled",
    title: overrides.title ?? "Untitled board",
    revision: overrides.revision ?? 0,
    createdAt,
    updatedAt: overrides.updatedAt ?? createdAt,
    pages: overrides.pages ?? [createDefaultPage()],
    entities: overrides.entities ?? {},
    assets: overrides.assets ?? {},
    styles: overrides.styles ?? {},
    extensions: overrides.extensions ?? {},
  };
}
