import type { EntityId } from "../document/types.ts";

export type SelectionModifier = "replace" | "add" | "toggle" | "subtract";

export function resolveSelection(
  currentSelection: readonly EntityId[],
  candidates: readonly EntityId[],
  modifier: SelectionModifier,
): readonly EntityId[] {
  const current = new Set(currentSelection);

  switch (modifier) {
    case "add":
      return orderedUnique([...currentSelection, ...candidates]);
    case "toggle":
      candidates.forEach((candidate) => {
        if (current.has(candidate)) {
          current.delete(candidate);
          return;
        }
        current.add(candidate);
      });
      return currentSelection
        .filter((entityId) => current.has(entityId))
        .concat(candidates.filter((entityId) => current.has(entityId) && !currentSelection.includes(entityId)));
    case "subtract":
      return currentSelection.filter((entityId) => !candidates.includes(entityId));
    case "replace":
    default:
      return orderedUnique(candidates);
  }
}

function orderedUnique(values: readonly EntityId[]): readonly EntityId[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}
