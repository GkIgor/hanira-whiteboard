import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  output,
  OnDestroy,
  ViewChild,
  inject,
} from "@angular/core";
import type { ContextMenuRequest, TextEditRequest } from "@hanira/board-engine";
import { BoardBridgeService } from "../../core/board-bridge/board-bridge.service";

@Component({
  selector: "app-board-canvas-host",
  templateUrl: "./board-canvas-host.component.html",
  styleUrl: "./board-canvas-host.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardCanvasHostComponent implements AfterViewInit, OnDestroy {
  private readonly boardBridge = inject(BoardBridgeService);
  readonly contextMenuRequested = output<ContextMenuRequest>();
  readonly textEditRequested = output<TextEditRequest>();
  protected readonly boardState = this.boardBridge.uiState;
  protected readonly documentSurface = this.boardBridge.documentSurfaceSnapshot;
  protected readonly canvasAccessibleLabel = computed(
    () =>
      `${this.documentSurface().title}, ${this.documentSurface().pageName}. Tool ${this.boardState().activeTool}. ${this.boardState().selectedIds.length} selected.`,
  );
  protected readonly canvasStatus = computed(
    () =>
      `${this.documentSurface().entityCount} entities. ${this.boardState().dirty ? "Unsaved changes." : "Saved state."}`,
  );

  @ViewChild("viewportHost", { static: true })
  private readonly viewportHostRef!: ElementRef<HTMLElement>;

  @ViewChild("canvasHost", { static: true })
  private readonly canvasRef!: ElementRef<HTMLCanvasElement>;

  private resizeObserver: ResizeObserver | null = null;

  ngAfterViewInit(): void {
    this.boardBridge.attach(this.canvasRef.nativeElement);

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }

      this.boardBridge.resize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
        devicePixelRatio: window.devicePixelRatio || 1,
      });
    });

    this.resizeObserver.observe(this.viewportHostRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.boardBridge.destroy();
  }

  protected requestContextMenu(event: MouseEvent): void {
    event.preventDefault();
    const bounds = this.canvasRef.nativeElement.getBoundingClientRect();
    const request = this.boardBridge.requestContextMenu({
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });

    this.contextMenuRequested.emit({
      ...request,
      screenPosition: {
        x: event.clientX,
        y: event.clientY,
      },
    });
  }

  protected requestTextEdit(event: MouseEvent): void {
    const bounds = this.canvasRef.nativeElement.getBoundingClientRect();
    const request = this.boardBridge.requestTextEdit({
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    });
    if (!request) {
      return;
    }

    this.textEditRequested.emit({
      ...request,
      screenBounds: {
        ...request.screenBounds,
        x: request.screenBounds.x + bounds.left,
        y: request.screenBounds.y + bounds.top,
      },
    });
  }

  protected handleCanvasKeydown(event: KeyboardEvent): void {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.boardBridge.deleteSelection();
      return;
    }

    if (event.key.toLowerCase() === "f") {
      event.preventDefault();
      this.boardBridge.fitSelection();
      return;
    }

    if (event.key === "0") {
      event.preventDefault();
      this.boardBridge.resetView();
    }
  }
}
