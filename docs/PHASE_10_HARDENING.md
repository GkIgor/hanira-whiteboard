# Phase 10 — Hardening Closure

## Completed

- Canvas host now exposes an accessible application region with document name, active tool, selection count, concise help text and a polite live status.
- Essential keyboard paths were added:
  - `Ctrl/Cmd+S` save;
  - `Ctrl/Cmd+Z` undo;
  - `Ctrl/Cmd+Shift+Z` and `Ctrl/Cmd+Y` redo;
  - `Delete`/`Backspace` delete selection;
  - canvas `F` fits selection;
  - canvas `0` resets view.
- Focus-visible coverage was extended to textareas, selects and the canvas.
- `prefers-reduced-motion: reduce` disables nonessential animation/transitions globally.
- Overlay inputs now expose contextual help/status through `aria-describedby`.
- Security audit script checks typed Tauri gateway boundaries, raw DOM/SVG use, Rust production `unwrap`/`expect`, and minimal Tauri capabilities.
- Board Engine benchmark script records spatial index and connector routing timings without external dependencies.
- Bundle metrics script measures generated JS/CSS and identifies initial assets from `index.html`.
- Static tests cover Phase 10 accessibility markers, shortcut wiring and local hardening scripts.

## Measurements

Latest local measurement on 2026-08-05:

- Angular development build initial total: 1.59 MB.
- Bundle metrics initial bytes: 1,593,025.
- Bundle metrics total JS/CSS bytes: 1,619,401.
- Design Lab lazy chunk: 26,376 bytes and not initial.
- Board Engine benchmark with 1,000 entities:
  - spatial index median: 3.955 ms;
  - connector routing median: 1.239 ms.

## Deferred

- Installer hardening remains tied to release packaging and signing pipeline.
- Official packs remain blocked on human license/provenance review.
- Visual regression screenshots need a browser automation runner before they can be made deterministic.
- WebGL/WebGPU remains rejected for now; no renderer change without benchmark data and a new ADR.

## Validation

- `pnpm audit:security`
- `pnpm benchmark:board-engine`
- `pnpm metrics:bundle`
- `cargo test --lib --bins`
- `pnpm exec tsc -p packages/board-engine/tsconfig.json`
- `node --experimental-strip-types --test packages/board-engine/test/*.test.ts`
- `pnpm exec ng build --configuration development`
