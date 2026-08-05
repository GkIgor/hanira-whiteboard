import { Injectable, inject, signal } from "@angular/core";
import { BoardBridgeService } from "../board-bridge/board-bridge.service";
import { DslGateway, type DslCompileResponse } from "../tauri/dsl.gateway";

interface DslWorkbenchState {
  readonly status: "idle" | "compiling" | "ready" | "error";
  readonly response: DslCompileResponse | null;
  readonly message: string;
}

@Injectable({ providedIn: "root" })
export class DslWorkbenchService {
  private readonly boardBridge = inject(BoardBridgeService);
  private readonly gateway = inject(DslGateway);
  private readonly stateSignal = signal<DslWorkbenchState>({
    status: "idle",
    response: null,
    message: "Compile DSL to preview deterministic commands.",
  });

  readonly state = this.stateSignal.asReadonly();

  async compile(source: string, dryRun: boolean): Promise<void> {
    const document = this.boardBridge.getDocumentSnapshot();
    this.stateSignal.set({
      status: "compiling",
      response: null,
      message: "Compiling DSL in Rust.",
    });

    try {
      const response = await this.gateway.compile({
        source,
        documentId: document.id,
        baseRevision: document.revision,
        dryRun,
        pageId: document.pages[0]?.id ?? "page-main",
      });
      this.stateSignal.set({
        status: response.ok ? "ready" : "error",
        response,
        message: response.summary,
      });
    } catch (error) {
      this.stateSignal.set({
        status: "error",
        response: null,
        message: error instanceof Error ? error.message : "DSL compilation failed.",
      });
    }
  }

  async apply(source: string): Promise<void> {
    await this.compile(source, false);
    const response = this.state().response;
    if (!response?.ok || !response.batch) {
      return;
    }

    const result = this.boardBridge.dispatchBatch(response.batch);
    if (!result.ok) {
      this.stateSignal.update((state) => ({
        ...state,
        status: "error",
        message: result.error.message,
      }));
      return;
    }

    this.stateSignal.update((state) => ({
      ...state,
      status: "ready",
      message: "DSL batch applied through the Board Engine reducer.",
    }));
  }
}
