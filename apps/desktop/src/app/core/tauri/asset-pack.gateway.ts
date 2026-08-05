import { Injectable } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";

export interface AssetPackSummary {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly trustState: string;
  readonly assetCount: number;
  readonly license: string;
  readonly provenanceAvailable: boolean;
}

export interface AssetSearchResult {
  readonly packId: string;
  readonly packName: string;
  readonly packVersion: string;
  readonly assetId: string;
  readonly name: string;
  readonly kind: string;
  readonly category?: string;
  readonly tags: readonly string[];
  readonly mediaType: string;
  readonly trustState: string;
  readonly snapshotHash: string;
}

export interface CompiledAsset {
  readonly packId: string;
  readonly packVersion: string;
  readonly assetId: string;
  readonly mediaType: string;
  readonly sourceHash: string;
  readonly compiledHash: string;
  readonly snapshotHash: string;
  readonly compiled: unknown;
}

export interface InstallPackResponse {
  readonly pack: AssetPackSummary;
  readonly compiledAssets: number;
  readonly warnings: readonly string[];
}

@Injectable({ providedIn: "root" })
export class AssetPackGateway {
  installExamplePack(): Promise<InstallPackResponse> {
    return invoke<InstallPackResponse>("install_example_asset_pack");
  }

  linkPackForDevelopment(sourceRoot: string): Promise<InstallPackResponse> {
    return invoke<InstallPackResponse>("link_asset_pack_for_development", {
      sourceRoot,
    });
  }

  listPacks(): Promise<readonly AssetPackSummary[]> {
    return invoke<readonly AssetPackSummary[]>("list_asset_packs");
  }

  searchAssets(query: string): Promise<readonly AssetSearchResult[]> {
    return invoke<readonly AssetSearchResult[]>("search_asset_packs", {
      query,
    });
  }

  getCompiledAsset(
    packId: string,
    assetId: string,
  ): Promise<CompiledAsset> {
    return invoke<CompiledAsset>("get_compiled_asset", {
      packId,
      assetId,
    });
  }
}
