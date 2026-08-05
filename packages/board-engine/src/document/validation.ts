import type {
  BoardDocument,
  BoardEntity,
  ConnectorEndpoint,
  ContainerEntity,
  EntityId,
  SnapshotAsset,
  ValidationIssue,
} from "./types.ts";

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const HASH_PATTERN = /^sha256:[a-f0-9]{64}$/;

export function validateBoardDocument(
  document: BoardDocument,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pageIds = new Set<string>();
  const seenEntityIds = new Set<string>();
  const rootOccurrences = new Map<EntityId, number>();

  if (document.schemaVersion !== 1) {
    issues.push(
      issue(
        "document.schema-version",
        "schemaVersion must be 1.",
        "/schemaVersion",
      ),
    );
  }

  if (!Number.isInteger(document.revision) || document.revision < 0) {
    issues.push(
      issue(
        "document.revision",
        "revision must be a non-negative integer.",
        "/revision",
      ),
    );
  }

  validateTimestamp(document.createdAt, "/createdAt", issues);
  validateTimestamp(document.updatedAt, "/updatedAt", issues);

  document.pages.forEach((page, pageIndex) => {
    if (pageIds.has(page.id)) {
      issues.push(
        issue(
          "page.duplicate-id",
          `Duplicate page id "${page.id}".`,
          `/pages/${pageIndex}/id`,
        ),
      );
    }
    pageIds.add(page.id);

    if (page.background && !COLOR_PATTERN.test(page.background.color)) {
      issues.push(
        issue(
          "page.background-color",
          "Page background color must be a hex string.",
          `/pages/${pageIndex}/background/color`,
        ),
      );
    }

    page.rootEntityIds.forEach((entityId, rootIndex) => {
      rootOccurrences.set(entityId, (rootOccurrences.get(entityId) ?? 0) + 1);
      if (!(entityId in document.entities)) {
        issues.push(
          issue(
            "page.root-missing-entity",
            `Root entity "${entityId}" does not exist.`,
            `/pages/${pageIndex}/rootEntityIds/${rootIndex}`,
          ),
        );
      }
    });
  });

  const entityEntries = Object.entries(document.entities) as [
    string,
    BoardEntity,
  ][];
  entityEntries.forEach(([key, entity]) => {
    if (seenEntityIds.has(entity.id)) {
      issues.push(
        issue(
          "entity.duplicate-id",
          `Duplicate entity id "${entity.id}".`,
          `/entities/${key}/id`,
        ),
      );
    }
    seenEntityIds.add(entity.id);

    if (key !== entity.id) {
      issues.push(
        issue(
          "entity.key-mismatch",
          `Entity map key "${key}" must match entity id "${entity.id}".`,
          `/entities/${key}`,
        ),
      );
    }

    validateEntity(document, entity, issues);
  });

  const assetEntries = Object.entries(document.assets) as [
    string,
    SnapshotAsset,
  ][];
  assetEntries.forEach(([key, asset]) => {
    if (!HASH_PATTERN.test(key)) {
      issues.push(
        issue(
          "asset.invalid-hash-key",
          `Asset key "${key}" is not a sha256 hash.`,
          `/assets/${key}`,
        ),
      );
    }
    if (!HASH_PATTERN.test(asset.snapshotHash)) {
      issues.push(
        issue(
          "asset.invalid-hash",
          `Asset snapshot hash "${asset.snapshotHash}" is invalid.`,
          `/assets/${key}/snapshotHash`,
        ),
      );
    }
    if (key !== asset.snapshotHash) {
      issues.push(
        issue(
          "asset.hash-mismatch",
          `Asset key "${key}" must match snapshotHash "${asset.snapshotHash}".`,
          `/assets/${key}`,
        ),
      );
    }
  });

  const entities = Object.values(document.entities) as BoardEntity[];
  entities.forEach((entity) => {
    const occurrenceCount = rootOccurrences.get(entity.id) ?? 0;
    if (entity.parentId === null) {
      if (occurrenceCount !== 1) {
        issues.push(
          issue(
            "entity.root-occurrence",
            `Root entity "${entity.id}" must appear exactly once in page rootEntityIds.`,
            `/entities/${entity.id}`,
          ),
        );
      }
    } else if (occurrenceCount > 0) {
      issues.push(
        issue(
          "entity.non-root-listed",
          `Non-root entity "${entity.id}" cannot appear in page rootEntityIds.`,
          `/entities/${entity.id}`,
        ),
      );
    }
  });

  issues.push(...validateEntityGraph(document));

  return issues;
}

function validateEntity(
  document: BoardDocument,
  entity: BoardEntity,
  issues: ValidationIssue[],
): void {
  if (!document.pages.some((page) => page.id === entity.pageId)) {
    issues.push(
      issue(
        "entity.page-missing",
        `Entity "${entity.id}" references missing page "${entity.pageId}".`,
        `/entities/${entity.id}/pageId`,
      ),
    );
  }

  validateFiniteNumber(
    entity.transform.x,
    "entity.transform.x",
    `/entities/${entity.id}/transform/x`,
    issues,
  );
  validateFiniteNumber(
    entity.transform.y,
    "entity.transform.y",
    `/entities/${entity.id}/transform/y`,
    issues,
  );
  validateFiniteNumber(
    entity.transform.rotation,
    "entity.transform.rotation",
    `/entities/${entity.id}/transform/rotation`,
    issues,
  );
  validateFiniteNumber(
    entity.transform.scaleX,
    "entity.transform.scaleX",
    `/entities/${entity.id}/transform/scaleX`,
    issues,
  );
  validateFiniteNumber(
    entity.transform.scaleY,
    "entity.transform.scaleY",
    `/entities/${entity.id}/transform/scaleY`,
    issues,
  );
  validateFiniteNumber(
    entity.size.width,
    "entity.size.width",
    `/entities/${entity.id}/size/width`,
    issues,
  );
  validateFiniteNumber(
    entity.size.height,
    "entity.size.height",
    `/entities/${entity.id}/size/height`,
    issues,
  );

  if (entity.size.width < 0 || entity.size.height < 0) {
    issues.push(
      issue(
        "entity.negative-size",
        `Entity "${entity.id}" cannot have negative size.`,
        `/entities/${entity.id}/size`,
      ),
    );
  }

  if (entity.transform.scaleX === 0 || entity.transform.scaleY === 0) {
    issues.push(
      issue(
        "entity.zero-scale",
        `Entity "${entity.id}" cannot have zero scale.`,
        `/entities/${entity.id}/transform`,
      ),
    );
  }

  if (entity.parentId !== null) {
    const parent = document.entities[entity.parentId];
    if (!parent) {
      issues.push(
        issue(
          "entity.parent-missing",
          `Entity "${entity.id}" references missing parent "${entity.parentId}".`,
          `/entities/${entity.id}/parentId`,
        ),
      );
    } else if (parent.type !== "container") {
      issues.push(
        issue(
          "entity.parent-not-container",
          `Entity "${entity.id}" parent "${entity.parentId}" must be a container.`,
          `/entities/${entity.id}/parentId`,
        ),
      );
    } else if (parent.pageId !== entity.pageId) {
      issues.push(
        issue(
          "entity.parent-cross-page",
          `Entity "${entity.id}" parent must be on the same page.`,
          `/entities/${entity.id}/parentId`,
        ),
      );
    } else if (!parent.childIds.includes(entity.id)) {
      issues.push(
        issue(
          "entity.parent-child-mismatch",
          `Entity "${entity.id}" must appear in parent "${entity.parentId}" childIds.`,
          `/entities/${entity.id}/parentId`,
        ),
      );
    }
  }

  if (entity.type === "container") {
    validateContainer(document, entity, issues);
  }

  if (entity.type === "connector") {
    validateConnectorTarget(document, entity.id, entity.from, "from", issues);
    validateConnectorTarget(document, entity.id, entity.to, "to", issues);
    entity.routing.waypoints.forEach((point, index) => {
      validateFiniteNumber(
        point.x,
        "connector.waypoint.x",
        `/entities/${entity.id}/routing/waypoints/${index}/x`,
        issues,
      );
      validateFiniteNumber(
        point.y,
        "connector.waypoint.y",
        `/entities/${entity.id}/routing/waypoints/${index}/y`,
        issues,
      );
    });
  }

  if (
    entity.type === "asset" &&
    !(entity.asset.snapshotHash in document.assets)
  ) {
    issues.push(
      issue(
        "entity.asset-missing-snapshot",
        `Asset entity "${entity.id}" references missing snapshot "${entity.asset.snapshotHash}".`,
        `/entities/${entity.id}/asset/snapshotHash`,
      ),
    );
  }
}

function validateContainer(
  document: BoardDocument,
  entity: ContainerEntity,
  issues: ValidationIssue[],
): void {
  const childIds = new Set<string>();

  entity.childIds.forEach((childId, index) => {
    if (childIds.has(childId)) {
      issues.push(
        issue(
          "container.duplicate-child",
          `Container "${entity.id}" repeats child "${childId}".`,
          `/entities/${entity.id}/childIds/${index}`,
        ),
      );
    }
    childIds.add(childId);

    const child = document.entities[childId];
    if (!child) {
      issues.push(
        issue(
          "container.child-missing",
          `Container "${entity.id}" references missing child "${childId}".`,
          `/entities/${entity.id}/childIds/${index}`,
        ),
      );
      return;
    }

    if (child.parentId !== entity.id) {
      issues.push(
        issue(
          "container.child-parent-mismatch",
          `Child "${childId}" must point back to parent "${entity.id}".`,
          `/entities/${entity.id}/childIds/${index}`,
        ),
      );
    }
  });

  const padding = entity.layout.padding;
  if (padding) {
    validateFiniteNumber(
      padding.top,
      "container.padding.top",
      `/entities/${entity.id}/layout/padding/top`,
      issues,
    );
    validateFiniteNumber(
      padding.right,
      "container.padding.right",
      `/entities/${entity.id}/layout/padding/right`,
      issues,
    );
    validateFiniteNumber(
      padding.bottom,
      "container.padding.bottom",
      `/entities/${entity.id}/layout/padding/bottom`,
      issues,
    );
    validateFiniteNumber(
      padding.left,
      "container.padding.left",
      `/entities/${entity.id}/layout/padding/left`,
      issues,
    );

    if (
      padding.top < 0 ||
      padding.right < 0 ||
      padding.bottom < 0 ||
      padding.left < 0
    ) {
      issues.push(
        issue(
          "container.padding-negative",
          `Container "${entity.id}" cannot have negative padding.`,
          `/entities/${entity.id}/layout/padding`,
        ),
      );
    }
  }

  if (entity.layout.gap !== undefined) {
    validateFiniteNumber(
      entity.layout.gap,
      "container.layout.gap",
      `/entities/${entity.id}/layout/gap`,
      issues,
    );
    if (entity.layout.gap < 0) {
      issues.push(
        issue(
          "container.gap-negative",
          `Container "${entity.id}" cannot have negative gap.`,
          `/entities/${entity.id}/layout/gap`,
        ),
      );
    }
  }
}

function validateConnectorTarget(
  document: BoardDocument,
  entityId: string,
  endpoint: ConnectorEndpoint,
  propertyName: "from" | "to",
  issues: ValidationIssue[],
): void {
  if (endpoint.kind === "entity" && !(endpoint.entityId in document.entities)) {
    issues.push(
      issue(
        "connector.target-missing",
        `Connector "${entityId}" target "${endpoint.entityId}" does not exist.`,
        `/entities/${entityId}/${propertyName}/entityId`,
      ),
    );
  }

  if (endpoint.kind === "point") {
    validateFiniteNumber(
      endpoint.x,
      "connector.point.x",
      `/entities/${entityId}/${propertyName}/x`,
      issues,
    );
    validateFiniteNumber(
      endpoint.y,
      "connector.point.y",
      `/entities/${entityId}/${propertyName}/y`,
      issues,
    );
  }
}

function validateEntityGraph(document: BoardDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const visiting = new Set<EntityId>();
  const visited = new Set<EntityId>();

  const entities = Object.values(document.entities) as BoardEntity[];
  entities.forEach((entity) => {
    if (visited.has(entity.id)) {
      return;
    }
    walkEntity(entity.id, document, visiting, visited, issues);
  });

  return issues;
}

function walkEntity(
  entityId: EntityId,
  document: BoardDocument,
  visiting: Set<EntityId>,
  visited: Set<EntityId>,
  issues: ValidationIssue[],
): void {
  if (visited.has(entityId)) {
    return;
  }

  if (visiting.has(entityId)) {
    issues.push(
      issue(
        "entity.cycle",
        `Entity cycle detected at "${entityId}".`,
        `/entities/${entityId}`,
      ),
    );
    return;
  }

  visiting.add(entityId);

  const entity = document.entities[entityId];
  if (entity?.type === "container") {
    entity.childIds.forEach((childId) =>
      walkEntity(childId, document, visiting, visited, issues),
    );
  }

  visiting.delete(entityId);
  visited.add(entityId);
}

function validateFiniteNumber(
  value: number,
  code: string,
  path: string,
  issues: ValidationIssue[],
): void {
  if (!Number.isFinite(value)) {
    issues.push(
      issue(code, `Value at "${path}" must be a finite number.`, path),
    );
  }
}

function validateTimestamp(
  value: string,
  path: string,
  issues: ValidationIssue[],
): void {
  if (Number.isNaN(Date.parse(value))) {
    issues.push(
      issue(
        "document.invalid-timestamp",
        `Timestamp at "${path}" must be ISO-8601 compatible.`,
        path,
      ),
    );
  }
}

function issue(code: string, message: string, path: string): ValidationIssue {
  return { code, message, path };
}
