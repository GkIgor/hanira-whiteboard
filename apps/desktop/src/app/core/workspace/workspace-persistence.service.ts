import { Injectable, computed, inject, signal } from "@angular/core";
import { BoardBridgeService } from "../board-bridge/board-bridge.service";
import {
  PersistenceGateway,
  type NativeError,
  type RecentFile,
  type RecoveryInfo,
} from "../tauri/persistence.gateway";

export interface WorkspacePersistenceState {
  readonly status: "idle" | "saving" | "loading" | "error";
  readonly lastSavedPath: string | null;
  readonly lastError: NativeError | null;
  readonly recentFiles: readonly RecentFile[];
  readonly recovery: RecoveryInfo | null;
}

const INITIAL_STATE: WorkspacePersistenceState = {
  status: "idle",
  lastSavedPath: null,
  lastError: null,
  recentFiles: [],
  recovery: null,
};

@Injectable({ providedIn: "root" })
export class WorkspacePersistenceService {
  private readonly boardBridge = inject(BoardBridgeService);
  private readonly persistenceGateway = inject(PersistenceGateway);
  private readonly stateSignal =
    signal<WorkspacePersistenceState>(INITIAL_STATE);

  readonly state = this.stateSignal.asReadonly();
  readonly statusLabel = computed(() => {
    const state = this.state();
    if (state.status === "saving") {
      return "Saving";
    }
    if (state.status === "loading") {
      return "Loading";
    }
    if (state.status === "error") {
      return state.lastError?.code ?? "Persistence error";
    }
    if (state.recovery?.available) {
      return "Recovery available";
    }
    return state.lastSavedPath ? "Saved locally" : "Local ready";
  });

  constructor() {
    void this.refreshPersistenceMetadata();
  }

  async savePrimaryDocument(): Promise<void> {
    this.patchState({ status: "saving", lastError: null });

    try {
      const result = await this.persistenceGateway.savePrimaryDocument(
        this.boardBridge.getDocumentSnapshot(),
      );
      this.boardBridge.markClean();
      await this.refreshPersistenceMetadata();
      this.patchState({
        status: "idle",
        lastSavedPath: result.path,
        lastError: null,
      });
    } catch (error) {
      this.patchState({
        status: "error",
        lastError: normalizeNativeError(error),
      });
    }
  }

  async loadPrimaryDocument(): Promise<void> {
    this.patchState({ status: "loading", lastError: null });

    try {
      const result = await this.persistenceGateway.loadPrimaryDocument();
      this.boardBridge.loadDocument(result.document);
      await this.refreshPersistenceMetadata();
      this.patchState({
        status: "idle",
        lastSavedPath: result.path,
        lastError: null,
      });
    } catch (error) {
      this.patchState({
        status: "error",
        lastError: normalizeNativeError(error),
      });
    }
  }

  async refreshPersistenceMetadata(): Promise<void> {
    try {
      const [recentFiles, recovery] = await Promise.all([
        this.persistenceGateway.listRecentFiles(),
        this.persistenceGateway.getRecoveryInfo(),
      ]);
      this.patchState({
        recentFiles,
        recovery,
      });
    } catch (error) {
      this.patchState({
        status: "error",
        lastError: normalizeNativeError(error),
      });
    }
  }

  private patchState(patch: Partial<WorkspacePersistenceState>): void {
    this.stateSignal.update((state) => ({
      ...state,
      ...patch,
    }));
  }
}

function normalizeNativeError(error: unknown): NativeError {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error
  ) {
    const nativeError = error as {
      readonly code: unknown;
      readonly message: unknown;
    };
    return {
      code: String(nativeError.code),
      message: String(nativeError.message),
    };
  }

  return {
    code: "persistence.unknown",
    message:
      error instanceof Error ? error.message : "Unknown persistence error.",
  };
}
