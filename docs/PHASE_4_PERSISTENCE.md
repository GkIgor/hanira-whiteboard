# Phase 4 Persistence Closure

Status: implemented for MVP local-first slice.

## Scope Completed

- Minimal `.hanira` archive support with ZIP-compatible stored entries.
- Archive payload contains `manifest.json` and `document.json`.
- Rust validates minimal `BoardDocument` shape before save/load: `schemaVersion`, `pages` and `entities`.
- Rust enforces archive and entry size limits and rejects unsafe archive entry names.
- Primary document save/load uses the Hanira platform data directory instead of frontend-mounted paths.
- `HANIRA_HOME` can override the data dir only when it is absolute and path-safe.
- Save writes a recovery journal before archive replacement and clears it after success.
- Save uses a temporary file plus rename for atomic replacement where the platform supports it.
- Recent files metadata is local JSON in the Hanira data directory.
- Angular accesses persistence only through `core/tauri/PersistenceGateway`.
- The application shell exposes MVP Open/Save actions without importing Tauri APIs or canonical document types.

## Intentional Limits

- The UI opens/saves the primary local document only. Arbitrary file picker integration belongs after the path/capability contract is expanded.
- The archive writer/reader supports stored ZIP entries only. Compressed entries are rejected.
- Recovery currently reports journal presence; replay/reconciliation is not implemented yet.
- Document validation is structural and minimal. Full schema validation/migrations remain part of later hardening.
- Cross-platform atomic replacement semantics still need platform-specific review, especially Windows overwrite behavior.

## Boundary Notes

- Rust owns filesystem, archive encoding, recent files and recovery metadata.
- Angular owns only shell actions and small persistence status state.
- Board Engine exposes a cloned persistence snapshot and a clean load boundary; it does not import Angular, Tauri or filesystem APIs.
- Loading a document resets command history and selection, preserving undo/redo semantics.
