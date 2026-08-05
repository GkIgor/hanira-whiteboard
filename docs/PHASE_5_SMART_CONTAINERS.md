# Phase 5 Smart Containers Closure

Status: implemented for MVP engine slice.

## Scope Completed

- Containers are treated as real hierarchy through `parentId`, ordered `childIds` and page roots.
- Added pure hierarchy helpers for ancestors, descendants, world transforms and world frames.
- Local/world transform composition now powers spatial bounds, hit-test, connector endpoints and renderer placement.
- `entity.reparent` preserves world position when moving to root or into a `free` container.
- `entity.reparent` inverse stores the previous local transform, so undo restores hierarchy and position.
- Added persistent container commands:
  - `container.set-layout`
  - `container.set-collapsed`
  - `container.resize`
  - `container.apply-layout`
- Added deterministic pure layout proposals for `horizontal`, `vertical` and MVP `grid`.
- `container.apply-layout` computes a deterministic proposal by default and stores explicit transforms in its inverse.
- Collapsed containers hide descendants from render/hit-test traversal.
- Connector endpoints resolve nested target positions and proxy to a collapsed ancestor when needed.
- Validation rejects parent/child mismatches, non-container parents and cycles.
- Command schema now includes the Phase 5 container command types.

## Intentional Limits

- Rotation is carried in transforms but hit-test/render bounds remain axis-aligned for MVP.
- Managed layout is explicit through `container.apply-layout`; changing layout mode does not automatically move children.
- Drag-to-reparent preview is not implemented yet. Current reparent coverage is command/reducer level.
- Auto-size and ungroup are not implemented in this phase.
- Collapsed connector proxy behavior is minimal and uses the collapsed ancestor frame.

## Boundary Notes

- All persistent hierarchy changes still pass through commands and reducer validation.
- Layout is pure and deterministic; proposals become command effects.
- Angular did not gain ownership over entities, layout or hierarchy state.
- Renderer consumes derived world placement and does not mutate the document.
