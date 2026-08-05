import { Injectable } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";
import type { BoardDocument } from "@hanira/board-engine";

export interface NativeError {
  readonly code: string;
  readonly message: string;
}

export interface SaveDocumentResponse {
  readonly path: string;
  readonly bytesWritten: number;
}

export interface LoadDocumentResponse {
  readonly path: string;
  readonly document: BoardDocument;
}

export interface RecentFile {
  readonly path: string;
  readonly title: string;
  readonly openedAt: string;
}

export interface RecoveryInfo {
  readonly available: boolean;
  readonly journalPath: string;
}

@Injectable({ providedIn: "root" })
export class PersistenceGateway {
  savePrimaryDocument(document: BoardDocument): Promise<SaveDocumentResponse> {
    return invoke<SaveDocumentResponse>("save_primary_hanira_document", {
      document,
    });
  }

  loadPrimaryDocument(): Promise<LoadDocumentResponse> {
    return invoke<LoadDocumentResponse>("load_primary_hanira_document");
  }

  listRecentFiles(): Promise<readonly RecentFile[]> {
    return invoke<readonly RecentFile[]>("list_recent_hanira_files");
  }

  getRecoveryInfo(): Promise<RecoveryInfo> {
    return invoke<RecoveryInfo>("get_hanira_recovery_info");
  }
}
