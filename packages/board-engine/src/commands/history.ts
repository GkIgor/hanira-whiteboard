import type {
  BoardCommandBatch,
  CommandHistoryState,
  HistoryEntry,
  UndoRedoResult,
} from "./types.ts";
import { applyBoardCommandBatch } from "./reducer.ts";
import type { BoardDocument } from "../document/types.ts";

export function createCommandHistoryState(document: BoardDocument): CommandHistoryState {
  return {
    document,
    undoStack: [],
    redoStack: [],
  };
}

export function commitBoardCommandBatch(
  history: CommandHistoryState,
  batch: BoardCommandBatch,
): UndoRedoResult {
  const result = applyBoardCommandBatch(history.document, batch);
  if (!result.ok) {
    return result;
  }

  const entry: HistoryEntry = {
    batch: {
      ...batch,
      baseRevision: history.document.revision,
      dryRun: false,
    },
    inverse: result.inverse,
    changeSet: result.changeSet,
  };

  return {
    ok: true,
    history: {
      document: result.document,
      undoStack: [...history.undoStack, entry],
      redoStack: [],
    },
    changeSet: result.changeSet,
  };
}

export function undoLastBatch(history: CommandHistoryState): UndoRedoResult {
  const entry = history.undoStack.at(-1);
  if (!entry) {
    return {
      ok: false,
      error: {
        code: "history.undo-empty",
        message: "Undo stack is empty.",
      },
    };
  }

  const batch = {
    ...entry.inverse,
    baseRevision: history.document.revision,
  };
  const result = applyBoardCommandBatch(history.document, batch);
  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    history: {
      document: result.document,
      undoStack: history.undoStack.slice(0, -1),
      redoStack: [...history.redoStack, { batch: entry.inverse, inverse: entry.batch, changeSet: result.changeSet }],
    },
    changeSet: result.changeSet,
  };
}

export function redoLastBatch(history: CommandHistoryState): UndoRedoResult {
  const entry = history.redoStack.at(-1);
  if (!entry) {
    return {
      ok: false,
      error: {
        code: "history.redo-empty",
        message: "Redo stack is empty.",
      },
    };
  }

  const batch = {
    ...entry.inverse,
    baseRevision: history.document.revision,
  };
  const result = applyBoardCommandBatch(history.document, batch);
  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    history: {
      document: result.document,
      undoStack: [...history.undoStack, { batch: entry.inverse, inverse: entry.batch, changeSet: result.changeSet }],
      redoStack: history.redoStack.slice(0, -1),
    },
    changeSet: result.changeSet,
  };
}
