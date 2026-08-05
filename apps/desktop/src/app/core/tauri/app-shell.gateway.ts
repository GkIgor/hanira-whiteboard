import { computed, Injectable, signal } from "@angular/core";
import { invoke } from "@tauri-apps/api/core";

interface BootstrapInfo {
  readonly label: string;
}

@Injectable({ providedIn: "root" })
export class AppShellGateway {
  private readonly bootstrapLabel = signal("Desktop placeholder pending");

  readonly label = computed(() => this.bootstrapLabel());

  constructor() {
    void this.loadBootstrapInfo();
  }

  private async loadBootstrapInfo(): Promise<void> {
    try {
      const info = await invoke<BootstrapInfo>("get_bootstrap_info");
      this.bootstrapLabel.set(info.label);
    } catch {
      this.bootstrapLabel.set("Browser shell fallback");
    }
  }
}
