import { Injectable } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";
import type { BoardDocument } from "@hanira/board-engine";

export interface ExportBoardRequest {
  readonly document: BoardDocument;
  readonly format: "svg" | "png";
  readonly scope: "board" | "selection";
  readonly selectedEntityIds: readonly string[];
  readonly scale: number;
  readonly includeBackground: boolean;
}

export interface ExportBoardResponse {
  readonly path: string;
  readonly format: string;
  readonly bytesWritten: number;
  readonly noticesPath: string;
  readonly warnings: readonly string[];
}

@Injectable({ providedIn: "root" })
export class ExportGateway {
  exportBoard(request: ExportBoardRequest): Promise<ExportBoardResponse> {
    return invoke<ExportBoardResponse>("export_hanira_board", {
      request,
    });
  }
}
