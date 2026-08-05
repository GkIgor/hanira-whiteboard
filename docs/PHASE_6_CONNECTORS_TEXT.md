# Phase 6 Connectors And Text Closure

Status: implemented for MVP engine and Angular overlay slice.

## Scope Completed

- Connector routing is derived through a dedicated routing module.
- Direct routing produces a deterministic single segment.
- Orthogonal routing supports explicit waypoints.
- Orthogonal routing has a deterministic automatic fallback that avoids simple axis-aligned obstacles without introducing A* yet.
- Routing exposes a `ConnectorRouterStrategy` interface so A* can be added later behind the same boundary.
- Routing obstacles are derived from visible non-connector entities and exclude the connector endpoint entities.
- Spatial bounds for connectors now use full routed paths, not only endpoint-to-endpoint bounds.
- Hit-test checks every connector route segment, including waypoint routes.
- Canvas renderer draws routed connector polylines and positions labels at the route midpoint.
- Connector anchors resolve through nested world frames and collapsed-container endpoint proxies.
- Added deterministic text measurement helper that does not depend on Canvas APIs.
- Board facade exposes `TextEditRequest` with screen bounds for a selected text entity.
- Angular renders a temporary DOM textarea overlay only while editing text.
- Text edit confirmation dispatches `entity.set-text`; cancellation does not mutate the document.
- The application seed uses orthogonal connector routing so the behavior is visible in the shell.

## Intentional Limits

- The automatic orthogonal router is a deterministic MVP fallback, not A*.
- Obstacle avoidance only considers axis-aligned segment intersections and rectangular world frames.
- Connector labels are rendered as simple route-midpoint text; label editing is not implemented yet.
- Text measurement is approximate and deterministic; platform font measurement via Canvas is deferred.
- Text overlay is opened by double-click only and is not yet a full rich text editor.

## Boundary Notes

- Routing, anchors, hit-test and label placement remain inside Board Engine.
- Angular owns only the temporary DOM editor and returns text through a typed bridge method.
- The editor does not receive or mutate `BoardDocument`; persistent text changes still go through `entity.set-text`.
- Renderer remains document-readonly and consumes derived routing data.
