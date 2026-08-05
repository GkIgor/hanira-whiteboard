import type {
  BoardDocument,
  ContainerEntity,
  ContainerLayout,
  EntityId,
  Transform,
} from "../document/types.ts";

export type ContainerLayoutProposal = Readonly<Record<EntityId, Transform>>;

const DEFAULT_PADDING = {
  top: 24,
  right: 24,
  bottom: 24,
  left: 24,
};

const DEFAULT_GAP = 16;

export function proposeContainerLayout(
  document: BoardDocument,
  containerId: EntityId,
): ContainerLayoutProposal {
  const container = document.entities[containerId];
  if (!container || container.type !== "container") {
    return {};
  }

  switch (container.layout.mode) {
    case "horizontal":
      return proposeLinearLayout(document, container, "horizontal");
    case "vertical":
      return proposeLinearLayout(document, container, "vertical");
    case "grid":
      return proposeGridLayout(document, container);
    case "free":
    default:
      return {};
  }
}

function proposeLinearLayout(
  document: BoardDocument,
  container: ContainerEntity,
  axis: "horizontal" | "vertical",
): ContainerLayoutProposal {
  const padding = container.layout.padding ?? DEFAULT_PADDING;
  const gap = container.layout.gap ?? DEFAULT_GAP;
  let cursorX = padding.left;
  let cursorY = padding.top;
  const proposal: Record<EntityId, Transform> = {};

  container.childIds.forEach((childId) => {
    const child = document.entities[childId];
    if (!child) {
      return;
    }

    proposal[childId] = {
      ...child.transform,
      x: cursorX,
      y: cursorY,
    };

    if (axis === "horizontal") {
      cursorX += child.size.width + gap;
    } else {
      cursorY += child.size.height + gap;
    }
  });

  return proposal;
}

function proposeGridLayout(
  document: BoardDocument,
  container: ContainerEntity,
): ContainerLayoutProposal {
  const padding = container.layout.padding ?? DEFAULT_PADDING;
  const gap = container.layout.gap ?? DEFAULT_GAP;
  const childCount = container.childIds.length;
  const columns = Math.max(1, Math.ceil(Math.sqrt(childCount)));
  const childSizes = container.childIds.map((childId) => {
    const child = document.entities[childId];
    return {
      width: child?.size.width ?? 0,
      height: child?.size.height ?? 0,
    };
  });
  const cellWidth = Math.max(...childSizes.map((size) => size.width), 0);
  const cellHeight = Math.max(...childSizes.map((size) => size.height), 0);
  const proposal: Record<EntityId, Transform> = {};

  container.childIds.forEach((childId, index) => {
    const child = document.entities[childId];
    if (!child) {
      return;
    }

    const column = index % columns;
    const row = Math.floor(index / columns);
    proposal[childId] = {
      ...child.transform,
      x: padding.left + column * (cellWidth + gap),
      y: padding.top + row * (cellHeight + gap),
    };
  });

  return proposal;
}

export function layoutEquals(
  left: ContainerLayout,
  right: ContainerLayout,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
