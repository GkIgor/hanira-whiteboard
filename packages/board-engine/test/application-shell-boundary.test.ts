import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const APP_SRC_DIR = join(process.cwd(), "apps/desktop/src/app");

test("Design Lab is loaded through an Angular lazy route", () => {
  const routesSource = readFileSync(join(APP_SRC_DIR, "app.routes.ts"), "utf8");

  assert.equal(routesSource.includes('path: "dev/design-lab"'), true);
  assert.equal(routesSource.includes("loadComponent"), true);
});

test("application shell does not import canonical board document types", () => {
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );

  assert.equal(appComponentSource.includes("BoardDocument"), false);
  assert.equal(appComponentSource.includes("BoardEntity"), false);
  assert.equal(appComponentSource.includes("entitiesById"), false);
});

test("application shell overlay placeholders do not call Tauri or filesystem directly", () => {
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );

  assert.equal(appComponentSource.includes("@tauri-apps/api"), false);
  assert.equal(appComponentSource.includes("invoke("), false);
  assert.equal(appComponentSource.includes("openExportDialog"), true);
  assert.equal(appComponentSource.includes("openSettingsDialog"), true);
});

test("Tauri invoke stays behind typed core gateways", () => {
  const appFiles = collectTypeScriptFiles(APP_SRC_DIR);
  const invokeCallers = appFiles.filter((filePath) =>
    readFileSync(filePath, "utf8").includes("invoke<"),
  );

  assert.deepEqual(
    invokeCallers
      .map((filePath) => filePath.replace(`${APP_SRC_DIR}/`, ""))
      .sort(),
    [
      "core/tauri/app-shell.gateway.ts",
      "core/tauri/asset-pack.gateway.ts",
      "core/tauri/dsl.gateway.ts",
      "core/tauri/export.gateway.ts",
      "core/tauri/persistence.gateway.ts",
    ],
  );
});

test("Text Commands panel delegates DSL compilation to typed service", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );

  assert.equal(appComponentSource.includes("DslWorkbenchService"), true);
  assert.equal(appTemplate.includes("(click)=\"previewTextCommands()\""), true);
  assert.equal(appTemplate.includes("(click)=\"applyTextCommands()\""), true);
  assert.equal(appTemplate.includes("dsl-preview"), true);
});

test("Phase 10 accessibility hardening covers canvas host and shortcut paths", () => {
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );
  const canvasTemplate = readFileSync(
    join(APP_SRC_DIR, "features/board/board-canvas-host.component.html"),
    "utf8",
  );
  const canvasSource = readFileSync(
    join(APP_SRC_DIR, "features/board/board-canvas-host.component.ts"),
    "utf8",
  );

  assert.equal(canvasTemplate.includes('role="application"'), true);
  assert.equal(canvasTemplate.includes("aria-describedby"), true);
  assert.equal(canvasTemplate.includes("aria-live=\"polite\""), true);
  assert.equal(canvasSource.includes("canvasAccessibleLabel"), true);
  assert.equal(canvasSource.includes("handleCanvasKeydown"), true);
  assert.equal(appComponentSource.includes("key.toLowerCase() === \"s\""), true);
  assert.equal(appComponentSource.includes("key.toLowerCase() === \"z\""), true);
});

test("Phase 10 local hardening scripts are registered", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
    scripts: Record<string, string>;
  };

  assert.equal(packageJson.scripts["audit:security"], "node tools/security-audit.mjs");
  assert.equal(
    packageJson.scripts["benchmark:board-engine"],
    "node --experimental-strip-types tools/benchmark-board-engine.mjs",
  );
  assert.equal(packageJson.scripts["metrics:bundle"], "node tools/bundle-metrics.mjs");
});

test("asset picker uses typed asset services and never renders raw SVG", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );

  assert.equal(appComponentSource.includes("AssetPackBrowserService"), true);
  assert.equal(appTemplate.includes("insertAsset(asset)"), true);
  assert.equal(appTemplate.includes("[innerHTML]"), false);
  assert.equal(appTemplate.includes("<svg"), false);
});

test("application shell contains Phase 3 golden flow overlays", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );

  [
    "board-empty-state",
    "context-menu",
    "command-palette",
    "asset-picker",
    "text-command-panel",
    "export-dialog",
    "settings-dialog",
    "Inspector",
  ].forEach((requiredMarker) => {
    assert.equal(
      appTemplate.includes(requiredMarker),
      true,
      `Missing ${requiredMarker}`,
    );
  });
});

test("application shell exposes Phase 4 local persistence actions", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );

  assert.equal(appTemplate.includes('(click)="loadPrimaryDocument()"'), true);
  assert.equal(appTemplate.includes('(click)="savePrimaryDocument()"'), true);
  assert.equal(
    appComponentSource.includes("WorkspacePersistenceService"),
    true,
  );
  assert.equal(appComponentSource.includes("loadPrimaryDocument"), true);
});

test("application shell wires temporary text editing without owning canonical entities", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );
  const appComponentSource = readFileSync(
    join(APP_SRC_DIR, "app.component.ts"),
    "utf8",
  );
  const canvasHostSource = readFileSync(
    join(APP_SRC_DIR, "features/board/board-canvas-host.component.ts"),
    "utf8",
  );

  assert.equal(appTemplate.includes("text-entity-editor"), true);
  assert.equal(
    appTemplate.includes('(textEditRequested)="openTextEdit($event)"'),
    true,
  );
  assert.equal(appComponentSource.includes("TextEditRequest"), true);
  assert.equal(canvasHostSource.includes("requestTextEdit"), true);
  assert.equal(appComponentSource.includes("BoardDocument"), false);
  assert.equal(appComponentSource.includes("BoardEntity"), false);
});

test("application dialogs wire the shared focus trap", () => {
  const appTemplate = readFileSync(
    join(APP_SRC_DIR, "app.component.html"),
    "utf8",
  );

  assert.equal(appTemplate.match(/trapOverlayFocus/g)?.length, 5);
});

test("Design Lab documents current Phase 3 overlay specimens", () => {
  const designLabTemplate = readFileSync(
    join(APP_SRC_DIR, "features/design-lab/design-lab.component.html"),
    "utf8",
  );

  [
    "Command palette",
    "Asset picker",
    "Text / Commands",
    "Export dialog",
    "Settings dialog",
  ].forEach((requiredMarker) => {
    assert.equal(
      designLabTemplate.includes(requiredMarker),
      true,
      `Missing ${requiredMarker}`,
    );
  });
});

function collectTypeScriptFiles(directory: string): readonly string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return collectTypeScriptFiles(fullPath);
    }

    return fullPath.endsWith(".ts") ? [fullPath] : [];
  });
}
