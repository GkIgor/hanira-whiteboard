# Phase 9 — DSL And AI Protocol Closure

## Completed

- DSL compiler core runs in Rust, not Node.
- Rust tokenizer produces source spans and stable diagnostics.
- Parser supports the documented MVP:
  - `container <id> "<label>" layout <mode> { ... }`
  - `service`, `database`, `cache`
  - `<from> -> <to> label "<label>"`
- Projection produces deterministic `BoardCommandBatch` JSON with `source: "dsl"`.
- The Board Engine remains the only layer that applies commands and mutates the canonical document.
- Printer returns deterministic normalized DSL for preview/review.
- Angular Text / Commands panel delegates compile/apply through typed services and gateways.
- Dry-run preview returns diagnostics, batch command count and base revision.

## Intentional Limits

- Grammar is intentionally small and structural; it does not encode full styles, assets or arbitrary transforms yet.
- Rust currently projects command JSON directly; future hardening should add a shared command schema validation step before IPC return.
- Approval policy is not implemented yet; destructive DSL commands are outside this MVP grammar.

## Validation

- `cargo test --lib --bins`
- `pnpm exec tsc -p packages/board-engine/tsconfig.json`
- `node --experimental-strip-types --test packages/board-engine/test/*.test.ts`
- `pnpm exec ng build --configuration development`
