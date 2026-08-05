# Phase 8 — Snapshots And Export Closure

## Completed

- Asset insertion uses a command batch: `asset.upsert-snapshot` followed by `entity.create`.
- Undo/redo removes the asset entity before removing an unused snapshot.
- Board documents can keep compiled snapshot payload, source pack metadata and provenance hashes.
- Documents can still render/export asset placeholders from snapshots when the pack is unavailable.
- `THIRD_PARTY_NOTICES.txt` generation is deterministic and deduplicated by pack metadata.
- Export is exposed through a typed Angular gateway and a narrow Rust command.
- SVG export writes a local file under Hanira exports and escapes text content.
- PNG export exists as a constrained MVP placeholder and returns an explicit warning.

## Intentional Limits

- Export rendering is a document-level MVP and does not yet reproduce the retained Canvas scene one-to-one.
- PNG export does not rasterize the full board yet; this needs an image/raster backend decision or dependency audit.
- Selection/container export is validated in the backend contract, but the current dialog submits board scope only.

## Validation

- `cargo test --lib --bins`
- `pnpm exec tsc -p packages/board-engine/tsconfig.json`
- `node --experimental-strip-types --test packages/board-engine/test/*.test.ts`
- `pnpm exec ng build --configuration development`
