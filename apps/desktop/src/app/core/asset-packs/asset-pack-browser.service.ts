import { Injectable, computed, inject, signal } from "@angular/core";
import {
  AssetPackGateway,
  type AssetSearchResult,
} from "../tauri/asset-pack.gateway";

interface AssetBrowserState {
  readonly status: "idle" | "loading" | "ready" | "error";
  readonly query: string;
  readonly results: readonly AssetSearchResult[];
  readonly message: string;
}

@Injectable({ providedIn: "root" })
export class AssetPackBrowserService {
  private readonly gateway = inject(AssetPackGateway);
  private readonly stateSignal = signal<AssetBrowserState>({
    status: "idle",
    query: "",
    results: [],
    message: "Install the local example pack to populate assets.",
  });

  readonly state = this.stateSignal.asReadonly();
  readonly resultCount = computed(() => this.state().results.length);

  async ensureExamplePackLoaded(): Promise<void> {
    this.stateSignal.update((state) => ({ ...state, status: "loading" }));
    try {
      await this.gateway.installExamplePack();
      const results = await this.gateway.searchAssets(this.state().query);
      this.stateSignal.set({
        status: "ready",
        query: this.state().query,
        results,
        message: results.length === 0 ? "No assets found." : "Local packs ready.",
      });
    } catch (error) {
      this.stateSignal.set({
        status: "error",
        query: this.state().query,
        results: [],
        message: error instanceof Error ? error.message : "Asset pack operation failed.",
      });
    }
  }

  async search(query: string): Promise<void> {
    this.stateSignal.update((state) => ({
      ...state,
      query,
      status: "loading",
    }));
    try {
      const results = await this.gateway.searchAssets(query);
      this.stateSignal.set({
        status: "ready",
        query,
        results,
        message: results.length === 0 ? "No assets found." : "Local packs ready.",
      });
    } catch (error) {
      this.stateSignal.set({
        status: "error",
        query,
        results: [],
        message: error instanceof Error ? error.message : "Asset search failed.",
      });
    }
  }

  getCompiledAsset(packId: string, assetId: string) {
    return this.gateway.getCompiledAsset(packId, assetId);
  }
}
