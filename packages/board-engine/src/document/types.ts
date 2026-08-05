export type EntityId = string;
export type PageId = string;
export type AssetHash = string;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
  readonly devicePixelRatio: number;
}

export interface Transform {
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface ContainerPadding {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface PageBackground {
  readonly type: "solid";
  readonly color: string;
}

export interface BoardPage {
  readonly id: PageId;
  readonly name: string;
  readonly rootEntityIds: readonly EntityId[];
  readonly background?: PageBackground;
}

export interface SnapshotAssetSource {
  readonly packId: string;
  readonly assetId: string;
  readonly packVersion: string;
}

export interface SnapshotAsset {
  readonly snapshotHash: AssetHash;
  readonly mediaType?: string;
  readonly path?: string;
  readonly byteLength?: number;
  readonly source?: SnapshotAssetSource;
  readonly provenance?: Readonly<Record<string, unknown>>;
  readonly compiled?: unknown;
}

export interface BaseEntity {
  readonly id: EntityId;
  readonly type: "shape" | "text" | "asset" | "container" | "connector";
  readonly pageId: PageId;
  readonly parentId: EntityId | null;
  readonly name?: string;
  readonly transform: Transform;
  readonly size: Size;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly style?: Readonly<Record<string, unknown>>;
}

export interface ShapeEntity extends BaseEntity {
  readonly type: "shape";
  readonly shape: "rectangle" | "ellipse";
}

export interface TextEntity extends BaseEntity {
  readonly type: "text";
  readonly text: string;
}

export interface AssetEntity extends BaseEntity {
  readonly type: "asset";
  readonly asset: SnapshotAsset;
}

export interface ContainerLayout {
  readonly mode: "free" | "horizontal" | "vertical" | "grid";
  readonly gap?: number;
  readonly alignment?: "start" | "center" | "end" | "stretch";
  readonly padding?: ContainerPadding;
}

export interface ContainerEntity extends BaseEntity {
  readonly type: "container";
  readonly childIds: readonly EntityId[];
  readonly layout: ContainerLayout;
  readonly collapsed: boolean;
}

export interface ConnectorEndpointEntityTarget {
  readonly kind: "entity";
  readonly entityId: EntityId;
  readonly anchor: "auto" | "top" | "right" | "bottom" | "left" | "center";
}

export interface ConnectorEndpointPointTarget {
  readonly kind: "point";
  readonly x: number;
  readonly y: number;
}

export type ConnectorEndpoint =
  | ConnectorEndpointEntityTarget
  | ConnectorEndpointPointTarget;

export interface ConnectorRouting {
  readonly mode: "direct" | "orthogonal";
  readonly waypoints: readonly Point[];
}

export interface ConnectorEntity extends BaseEntity {
  readonly type: "connector";
  readonly from: ConnectorEndpoint;
  readonly to: ConnectorEndpoint;
  readonly routing: ConnectorRouting;
  readonly label?: string;
}

export type BoardEntity =
  | ShapeEntity
  | TextEntity
  | AssetEntity
  | ContainerEntity
  | ConnectorEntity;

export interface BoardDocument {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly title: string;
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly pages: readonly BoardPage[];
  readonly entities: Readonly<Record<EntityId, BoardEntity>>;
  readonly assets: Readonly<Record<AssetHash, SnapshotAsset>>;
  readonly styles?: Readonly<Record<string, unknown>>;
  readonly extensions?: Readonly<Record<string, unknown>>;
}

export interface EntityPlacement {
  readonly pageId: PageId;
  readonly parentId: EntityId | null;
  readonly index: number;
}

export interface EntitySnapshot {
  readonly entities: readonly BoardEntity[];
  readonly placements: Readonly<Record<EntityId, EntityPlacement>>;
}

export interface ValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly path: string;
}
