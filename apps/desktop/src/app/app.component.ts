import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { Router, RouterOutlet } from "@angular/router";
import { BoardCanvasHostComponent } from "./features/board/board-canvas-host.component";
import { BoardBridgeService } from "./core/board-bridge/board-bridge.service";
import { AppShellGateway } from "./core/tauri/app-shell.gateway";
import { WorkspacePersistenceService } from "./core/workspace/workspace-persistence.service";
import { AssetPackBrowserService } from "./core/asset-packs/asset-pack-browser.service";
import { DslWorkbenchService } from "./core/dsl/dsl-workbench.service";
import { ExportGateway } from "./core/tauri/export.gateway";
import type { ContextMenuRequest, TextEditRequest } from "@hanira/board-engine";
import type { AssetSearchResult } from "./core/tauri/asset-pack.gateway";

interface PaletteAction {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly category:
    | "Command"
    | "View"
    | "History"
    | "Assets"
    | "Export"
    | "Settings"
    | "Developer";
  readonly disabled: boolean;
  readonly run: () => void;
}

interface PaletteActionGroup {
  readonly category: PaletteAction["category"];
  readonly actions: readonly PaletteAction[];
}

interface TextEditDraft {
  readonly request: TextEditRequest;
  readonly draft: string;
}

type ApplicationOverlay =
  | "none"
  | "command-palette"
  | "asset-picker"
  | "text-commands"
  | "export-dialog"
  | "settings-dialog";

const PALETTE_CATEGORY_ORDER: readonly PaletteAction["category"][] = [
  "Command",
  "Assets",
  "Export",
  "Settings",
  "View",
  "History",
  "Developer",
];

@Component({
  selector: "app-root",
  imports: [RouterOutlet, BoardCanvasHostComponent],
  templateUrl: "./app.component.html",
  styleUrl: "./app.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  private readonly boardBridge = inject(BoardBridgeService);
  private readonly appShellGateway = inject(AppShellGateway);
  private readonly workspacePersistence = inject(WorkspacePersistenceService);
  private readonly assetPackBrowser = inject(AssetPackBrowserService);
  private readonly dslWorkbench = inject(DslWorkbenchService);
  private readonly exportGateway = inject(ExportGateway);
  private readonly router = inject(Router);

  private readonly contextMenuSignal = signal<ContextMenuRequest | null>(null);
  private readonly textEditDraftSignal = signal<TextEditDraft | null>(null);
  private readonly activeOverlaySignal = signal<ApplicationOverlay>("none");
  private readonly paletteQuerySignal = signal("");
  private readonly activePaletteIndexSignal = signal(0);
  private restoreFocusTarget: HTMLElement | null = null;
  protected readonly paletteInput =
    viewChild<ElementRef<HTMLInputElement>>("paletteInput");
  protected readonly assetSearchInput =
    viewChild<ElementRef<HTMLInputElement>>("assetSearchInput");
  protected readonly textCommandsEditor =
    viewChild<ElementRef<HTMLTextAreaElement>>("textCommandsEditor");
  protected readonly exportFormatSelect =
    viewChild<ElementRef<HTMLSelectElement>>("exportFormatSelect");
  protected readonly settingsThemeSelect = viewChild<
    ElementRef<HTMLSelectElement>
  >("settingsThemeSelect");
  protected readonly textEntityEditor =
    viewChild<ElementRef<HTMLTextAreaElement>>("textEntityEditor");
  protected readonly routeActive = signal(false);
  protected readonly shellLabel = this.appShellGateway.label;
  protected readonly persistenceState = this.workspacePersistence.state;
  protected readonly persistenceStatusLabel =
    this.workspacePersistence.statusLabel;
  protected readonly assetBrowserState = this.assetPackBrowser.state;
  protected readonly assetResultCount = this.assetPackBrowser.resultCount;
  protected readonly dslWorkbenchState = this.dslWorkbench.state;
  protected readonly boardState = this.boardBridge.uiState;
  protected readonly selectionSnapshot = this.boardBridge.selectionSnapshot;
  protected readonly documentSurface = this.boardBridge.documentSurfaceSnapshot;
  protected readonly contextMenu = this.contextMenuSignal.asReadonly();
  protected readonly textEditDraft = this.textEditDraftSignal.asReadonly();
  protected readonly activeOverlay = this.activeOverlaySignal.asReadonly();
  protected readonly commandPaletteOpen = computed(
    () => this.activeOverlay() === "command-palette",
  );
  protected readonly assetPickerOpen = computed(
    () => this.activeOverlay() === "asset-picker",
  );
  protected readonly textCommandsOpen = computed(
    () => this.activeOverlay() === "text-commands",
  );
  protected readonly exportDialogOpen = computed(
    () => this.activeOverlay() === "export-dialog",
  );
  protected readonly settingsDialogOpen = computed(
    () => this.activeOverlay() === "settings-dialog",
  );
  protected readonly paletteQuery = this.paletteQuerySignal.asReadonly();
  protected readonly activePaletteIndex =
    this.activePaletteIndexSignal.asReadonly();
  protected readonly selectionCount = computed(
    () => this.boardState().selectedIds.length,
  );
  protected readonly selectionSummary = computed(
    () => this.selectionSnapshot().label,
  );
  protected readonly selectionIdsLabel = computed(() =>
    this.selectionSnapshot()
      .items.map((item) => item.id)
      .join(", "),
  );
  protected readonly selectionTypeLabel = computed(() => {
    const snapshot = this.selectionSnapshot();
    if (snapshot.items.length === 0) {
      return "none";
    }
    return snapshot.mixedTypes ? "mixed" : snapshot.items[0]!.type;
  });
  protected readonly selectionXLabel = computed(() => {
    const snapshot = this.selectionSnapshot();
    return snapshot.kind === "single"
      ? String(snapshot.items[0]!.position.x)
      : "mixed";
  });
  protected readonly selectionYLabel = computed(() => {
    const snapshot = this.selectionSnapshot();
    return snapshot.kind === "single"
      ? String(snapshot.items[0]!.position.y)
      : "mixed";
  });
  protected readonly zoomPercentage = computed(
    () => `${Math.round(this.boardState().zoom * 100)}%`,
  );
  protected readonly paletteActions = computed<readonly PaletteAction[]>(() => [
    {
      id: "add-note",
      label: "Add note",
      hint: "Create a text note through the command reducer",
      category: "Command",
      disabled: false,
      run: () => this.addNote(),
    },
    {
      id: "save",
      label: "Save",
      hint: "Write the active board to the local Hanira data dir",
      category: "Command",
      disabled: this.persistenceState().status === "saving",
      run: () => {
        void this.savePrimaryDocument();
      },
    },
    {
      id: "open-primary",
      label: "Open local board",
      hint: "Load the primary board from the local Hanira data dir",
      category: "Command",
      disabled: this.persistenceState().status === "loading",
      run: () => {
        void this.loadPrimaryDocument();
      },
    },
    {
      id: "open-text-commands",
      label: "Open Text / Commands",
      hint: "Draft command text for deterministic preview",
      category: "Command",
      disabled: false,
      run: () => this.openTextCommands(),
    },
    {
      id: "open-assets",
      label: "Open asset picker",
      hint: "Browse local declarative assets for insertion",
      category: "Assets",
      disabled: false,
      run: () => this.openAssetPicker(),
    },
    {
      id: "open-export",
      label: "Open export dialog",
      hint: "Configure local export settings",
      category: "Export",
      disabled: false,
      run: () => this.openExportDialog(),
    },
    {
      id: "open-settings",
      label: "Open settings",
      hint: "Adjust local application preferences",
      category: "Settings",
      disabled: false,
      run: () => this.openSettingsDialog(),
    },
    {
      id: "fit-selection",
      label: "Fit selection",
      hint: "Center the camera on the current selection",
      category: "View",
      disabled: this.selectionCount() === 0,
      run: () => this.fitSelection(),
    },
    {
      id: "delete-selection",
      label: "Delete selection",
      hint: "Delete selected entities through a command batch",
      category: "Command",
      disabled: this.selectionCount() === 0,
      run: () => this.deleteSelection(),
    },
    {
      id: "reset-view",
      label: "Reset view",
      hint: "Return camera to the default board position",
      category: "View",
      disabled: false,
      run: () => this.resetView(),
    },
    {
      id: "undo",
      label: "Undo",
      hint: "Revert the latest command batch",
      category: "History",
      disabled: !this.boardState().canUndo,
      run: () => this.undo(),
    },
    {
      id: "redo",
      label: "Redo",
      hint: "Reapply the latest undone command batch",
      category: "History",
      disabled: !this.boardState().canRedo,
      run: () => this.redo(),
    },
    {
      id: "design-lab",
      label: "Open Design Lab",
      hint: "Inspect tokens and primitive states",
      category: "Developer",
      disabled: false,
      run: () => this.openDesignLab(),
    },
  ]);
  protected readonly filteredPaletteActions = computed(() => {
    const query = this.paletteQuery().trim().toLowerCase();
    if (!query) {
      return this.paletteActions();
    }

    return this.paletteActions().filter((action) =>
      `${action.label} ${action.hint} ${action.category}`
        .toLowerCase()
        .includes(query),
    );
  });
  protected readonly groupedPaletteActions = computed<
    readonly PaletteActionGroup[]
  >(() => {
    const actions = this.filteredPaletteActions();
    return PALETTE_CATEGORY_ORDER.map((category) => ({
      category,
      actions: actions.filter((action) => action.category === category),
    })).filter((group) => group.actions.length > 0);
  });
  protected readonly activePaletteAction = computed(() => {
    const actions = this.filteredPaletteActions();
    return actions[this.activePaletteIndex()] ?? null;
  });

  @HostListener("window:keydown", ["$event"])
  protected handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      this.closeTopOverlay();
      return;
    }

    const target = event.target;
    const isTextInput =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;

    if (isTextInput) {
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.toggleCommandPalette();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      void this.savePrimaryDocument();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) {
        this.redo();
      } else {
        this.undo();
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.redo();
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      if (this.selectionCount() > 0) {
        event.preventDefault();
        this.deleteSelection();
      }
    }
  }

  protected addNote(): void {
    this.boardBridge.addDemoNote();
    this.closeOverlays();
  }

  protected async savePrimaryDocument(): Promise<void> {
    await this.workspacePersistence.savePrimaryDocument();
    this.closeOverlays();
  }

  protected async loadPrimaryDocument(): Promise<void> {
    await this.workspacePersistence.loadPrimaryDocument();
    this.closeOverlays();
  }

  protected undo(): void {
    this.boardBridge.undo();
    this.closeOverlays();
  }

  protected redo(): void {
    this.boardBridge.redo();
    this.closeOverlays();
  }

  protected resetView(): void {
    this.boardBridge.resetView();
    this.closeOverlays();
  }

  protected fitSelection(): void {
    this.boardBridge.fitSelection();
    this.closeOverlays();
  }

  protected deleteSelection(): void {
    this.boardBridge.deleteSelection();
    this.closeOverlays();
  }

  protected openAssetPicker(): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("asset-picker");
    void this.assetPackBrowser.ensureExamplePackLoaded();
    queueMicrotask(() => this.assetSearchInput()?.nativeElement.focus());
  }

  protected openCommandPalette(): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("command-palette");
    this.activePaletteIndexSignal.set(0);
    queueMicrotask(() => this.paletteInput()?.nativeElement.focus());
  }

  protected openTextCommands(): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("text-commands");
    queueMicrotask(() => this.textCommandsEditor()?.nativeElement.focus());
  }

  protected openExportDialog(): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("export-dialog");
    queueMicrotask(() => this.exportFormatSelect()?.nativeElement.focus());
  }

  protected handleAssetSearchInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      void this.assetPackBrowser.search(target.value);
    }
  }

  protected searchAssets(query: string): void {
    void this.assetPackBrowser.search(query);
  }

  protected installExampleAssetPack(): void {
    void this.assetPackBrowser.ensureExamplePackLoaded();
  }

  protected async insertAsset(asset: AssetSearchResult): Promise<void> {
    const compiled = await this.assetPackBrowser.getCompiledAsset(
      asset.packId,
      asset.assetId,
    );
    this.boardBridge.insertCompiledAsset(compiled, asset.name);
    this.closeOverlays();
  }

  protected async exportBoard(): Promise<void> {
    const format = this.exportFormatSelect()?.nativeElement.value === "PNG" ? "png" : "svg";
    await this.exportGateway.exportBoard({
      document: this.boardBridge.getDocumentSnapshot(),
      format,
      scope: "board",
      selectedEntityIds: this.boardState().selectedIds,
      scale: 1,
      includeBackground: true,
    });
    this.closeOverlays();
  }

  protected previewTextCommands(): void {
    const source = this.textCommandsEditor()?.nativeElement.value ?? "";
    void this.dslWorkbench.compile(source, true);
  }

  protected applyTextCommands(): void {
    const source = this.textCommandsEditor()?.nativeElement.value ?? "";
    void this.dslWorkbench.apply(source);
  }

  protected openSettingsDialog(): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("settings-dialog");
    queueMicrotask(() => this.settingsThemeSelect()?.nativeElement.focus());
  }

  protected openDesignLab(): void {
    void this.router.navigateByUrl("/dev/design-lab");
    this.closeOverlays();
  }

  protected openContextMenu(request: ContextMenuRequest): void {
    this.captureFocusTarget();
    this.textEditDraftSignal.set(null);
    this.contextMenuSignal.set({
      ...request,
      screenPosition: clampContextMenuPosition(request.screenPosition),
    });
    this.activeOverlaySignal.set("none");
  }

  protected openTextEdit(request: TextEditRequest): void {
    this.captureFocusTarget();
    this.contextMenuSignal.set(null);
    this.activeOverlaySignal.set("none");
    this.textEditDraftSignal.set({
      request,
      draft: request.text,
    });
    queueMicrotask(() => {
      const editor = this.textEntityEditor()?.nativeElement;
      editor?.focus();
      editor?.select();
    });
  }

  protected updateTextEditDraft(value: string): void {
    const current = this.textEditDraft();
    if (!current) {
      return;
    }

    this.textEditDraftSignal.set({
      ...current,
      draft: value,
    });
  }

  protected handleTextEditInput(event: Event): void {
    const target = event.target;
    this.updateTextEditDraft(
      target instanceof HTMLTextAreaElement ? target.value : "",
    );
  }

  protected confirmTextEdit(): void {
    const current = this.textEditDraft();
    if (!current) {
      return;
    }

    this.boardBridge.setText(current.request.entityId, current.draft);
    this.textEditDraftSignal.set(null);
    this.restoreFocus();
  }

  protected cancelTextEdit(): void {
    this.textEditDraftSignal.set(null);
    this.restoreFocus();
  }

  protected handleTextEditKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      this.confirmTextEdit();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      this.cancelTextEdit();
    }
  }

  protected closeOverlays(): void {
    this.contextMenuSignal.set(null);
    this.textEditDraftSignal.set(null);
    this.activeOverlaySignal.set("none");
    this.restoreFocus();
  }

  protected toggleCommandPalette(): void {
    if (this.activeOverlaySignal() === "command-palette") {
      this.activeOverlaySignal.set("none");
      this.restoreFocus();
      return;
    }
    this.openCommandPalette();
  }

  protected updatePaletteQuery(value: string): void {
    this.paletteQuerySignal.set(value);
    this.activePaletteIndexSignal.set(0);
  }

  protected handlePaletteInput(event: Event): void {
    const target = event.target;
    this.updatePaletteQuery(
      target instanceof HTMLInputElement ? target.value : "",
    );
  }

  protected runPaletteAction(action: PaletteAction): void {
    if (action.disabled) {
      return;
    }
    action.run();
  }

  protected runFirstPaletteAction(): void {
    const action =
      this.activePaletteAction() ?? this.filteredPaletteActions()[0];
    if (!action) {
      return;
    }
    this.runPaletteAction(action);
  }

  protected handlePaletteKeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.moveActivePaletteIndex(1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.moveActivePaletteIndex(-1);
    }
  }

  protected trapOverlayFocus(event: KeyboardEvent): void {
    if (event.key !== "Tab") {
      return;
    }

    const container = event.currentTarget;
    if (!(container instanceof HTMLElement)) {
      return;
    }

    const focusableElements = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.offsetParent !== null);

    const firstElement = focusableElements[0];
    const lastElement = focusableElements.at(-1);
    if (!firstElement || !lastElement) {
      return;
    }

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  protected isPaletteActionActive(index: number): boolean {
    return index === this.activePaletteIndex();
  }

  protected setActivePaletteIndex(index: number): void {
    this.activePaletteIndexSignal.set(index);
  }

  protected isPaletteActionActiveById(actionId: string): boolean {
    return this.activePaletteAction()?.id === actionId;
  }

  protected setActivePaletteAction(actionId: string): void {
    const index = this.filteredPaletteActions().findIndex(
      (action) => action.id === actionId,
    );
    if (index >= 0) {
      this.activePaletteIndexSignal.set(index);
    }
  }

  protected runContextAction(action: string): void {
    switch (action) {
      case "add-note":
        this.addNote();
        break;
      case "reset-view":
        this.resetView();
        break;
      case "open-command-palette":
        this.openCommandPalette();
        break;
      case "open-text-commands":
        this.openTextCommands();
        break;
      case "open-assets":
        this.openAssetPicker();
        break;
      case "open-export":
        this.openExportDialog();
        break;
      case "open-settings":
        this.openSettingsDialog();
        break;
      case "fit-selection":
        this.fitSelection();
        break;
      case "delete-target":
        if (this.contextMenu()) {
          this.boardBridge.deleteTarget(this.contextMenu()!);
        }
        this.closeOverlays();
        break;
      case "inspect-entity":
      case "inspect-connector":
      default:
        this.contextMenuSignal.set(null);
        break;
    }
  }

  protected contextActionLabel(action: string): string {
    const labels: Record<string, string> = {
      "add-note": "Add note",
      "open-command-palette": "Command palette",
      "open-text-commands": "Text / Commands",
      "open-assets": "Open assets",
      "open-export": "Export",
      "open-settings": "Settings",
      "reset-view": "Reset view",
      "inspect-entity": "Inspect entity",
      "inspect-connector": "Inspect connector",
      "fit-selection": "Fit selection",
      "delete-target": "Delete",
    };

    return labels[action] ?? action;
  }

  protected contextTargetLabel(request: ContextMenuRequest): string {
    if (request.target.type === "canvas") {
      return "Canvas";
    }
    if (request.target.type === "connector") {
      return request.target.connectorId;
    }
    return request.target.entityIds.join(", ");
  }

  protected setRouteActive(active: boolean): void {
    this.routeActive.set(active);
  }

  private closeTopOverlay(): void {
    if (this.textEditDraftSignal()) {
      this.cancelTextEdit();
      return;
    }
    if (this.activeOverlaySignal() !== "none") {
      this.activeOverlaySignal.set("none");
      this.restoreFocus();
      return;
    }
    if (this.contextMenuSignal()) {
      this.contextMenuSignal.set(null);
      this.restoreFocus();
    }
  }

  private captureFocusTarget(): void {
    const activeElement = document.activeElement;
    this.restoreFocusTarget =
      activeElement instanceof HTMLElement ? activeElement : null;
  }

  private restoreFocus(): void {
    this.restoreFocusTarget?.focus();
    this.restoreFocusTarget = null;
  }

  private moveActivePaletteIndex(delta: number): void {
    const actions = this.filteredPaletteActions();
    if (actions.length === 0) {
      this.activePaletteIndexSignal.set(0);
      return;
    }

    const nextIndex =
      (this.activePaletteIndex() + delta + actions.length) % actions.length;
    this.activePaletteIndexSignal.set(nextIndex);
  }
}

function clampContextMenuPosition(position: {
  readonly x: number;
  readonly y: number;
}): {
  readonly x: number;
  readonly y: number;
} {
  const menuWidth = 220;
  const menuHeight = 204;
  const gap = 8;
  const maxX = Math.max(gap, window.innerWidth - menuWidth - gap);
  const maxY = Math.max(gap, window.innerHeight - menuHeight - gap);

  return {
    x: Math.min(maxX, Math.max(gap, position.x)),
    y: Math.min(maxY, Math.max(gap, position.y)),
  };
}
