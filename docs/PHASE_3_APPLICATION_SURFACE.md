# Phase 3 Application Surface Closure

Status: implemented for MVP vertical slice.

## Scope Completed

- Canonical Angular shell with top bar, tool rail, board host, inspector dock, status bar and overlay root.
- Initial tokenized primitives as CSS classes for buttons, tool buttons, fields, menu rows, property rows, dialogs and overlay panels.
- Basic inspector driven by `SelectionSnapshot`, without Angular reading the canonical `BoardDocument`.
- Context menu rendered by Angular from engine `ContextMenuRequest`.
- Command palette with local search, grouped results, keyboard navigation, active result state and focus restore.
- Golden visual flows for empty board, selection/inspector, context menu, command palette, asset picker, Text / Commands, Export and Settings.
- Lazy `/dev/design-lab` route with current primitive and overlay specimens.

## Intentional Placeholders

- Asset Picker does not install, read or execute Asset Packs. Real pack behavior belongs to Phase 7.
- Text / Commands does not parse, preview or apply DSL. Command projection belongs to Phase 9.
- Export dialog does not call Tauri, filesystem or export backends. Real export belongs to Phase 8.
- Settings dialog does not persist preferences yet. Local settings persistence belongs after application storage is introduced.

## Boundary Notes

- Board Engine owns canvas frame, hit-test, camera, selection and document mutations.
- Angular owns shell, overlays, dialogs, panels and keyboard flow for application chrome.
- Application shell consumes small snapshots and typed requests from the bridge; it does not import canonical document/entity types.
