# Phase 7 — Asset Packs Closure

## Completed

- Rust owns Asset Pack filesystem access, install, link registry, cache, hashing and validation.
- Copy install uses staging and activation under `HANIRA_HOME/packs/installed/<pack-id>/<version>/`.
- Link mode stores approved development roots in `HANIRA_HOME/packs/linked/registry.json` and revalidates before use.
- Pack paths reject absolute paths, traversal, backslashes and symlink escape.
- SVG content is compiled by a Rust allowlist into deterministic JSON; raw SVG is never rendered in Angular DOM.
- Raster assets are signature-inspected for PNG/WebP before entering cache.
- Search indexes pack id, names, categories, tags, aliases and semantic metadata.
- Trust state is carried as metadata and never relaxes validation.
- License/provenance metadata produces deterministic notices.

## Intentional Limits

- The current SVG compiler is conservative and string-based; a future hardening pass should replace it with a dedicated XML parser before official third-party packs.
- The UI installs the local example pack for development instead of exposing a full file picker.
- Official pack distribution remains blocked on human license/provenance review.

## Validation

- `cargo test --lib --bins`
- `pnpm exec tsc -p packages/board-engine/tsconfig.json`
- `node --experimental-strip-types --test packages/board-engine/test/*.test.ts`
- `pnpm exec ng build --configuration development`
