import { Injectable } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";
import type { BoardCommandBatch } from "@hanira/board-engine";

export interface DslCompileRequest {
  readonly source: string;
  readonly documentId: string;
  readonly baseRevision: number;
  readonly dryRun: boolean;
  readonly pageId: string;
}

export interface DslDiagnostic {
  readonly code: string;
  readonly message: string;
  readonly severity: "error" | "warning";
  readonly span: {
    readonly start: number;
    readonly end: number;
    readonly line: number;
    readonly column: number;
  };
}

export interface DslCompileResponse {
  readonly ok: boolean;
  readonly revision: number;
  readonly diagnostics: readonly DslDiagnostic[];
  readonly ast: unknown | null;
  readonly batch: BoardCommandBatch | null;
  readonly printed: string | null;
  readonly summary: string;
}

@Injectable({ providedIn: "root" })
export class DslGateway {
  compile(request: DslCompileRequest): Promise<DslCompileResponse> {
    return invoke<DslCompileResponse>("compile_hanira_dsl", {
      request,
    });
  }
}
