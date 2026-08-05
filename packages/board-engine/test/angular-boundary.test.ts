import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ENGINE_SRC_DIR = join(process.cwd(), "packages/board-engine/src");

test("board engine source does not import Angular", () => {
  const offenders = collectTypeScriptFiles(ENGINE_SRC_DIR).filter((filePath) =>
    readFileSync(filePath, "utf8").includes("@angular/"),
  );

  assert.deepEqual(offenders, []);
});

test("board engine exposes context menu requests without owning Angular overlay flow", () => {
  const facadeSource = readFileSync(
    join(ENGINE_SRC_DIR, "interaction/canvas-board-facade.ts"),
    "utf8",
  );

  assert.equal(facadeSource.includes('addEventListener("contextmenu"'), false);
  assert.equal(facadeSource.includes("requestContextMenu"), true);
});

function collectTypeScriptFiles(directory: string): readonly string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      return collectTypeScriptFiles(fullPath);
    }

    return fullPath.endsWith(".ts") ? [fullPath] : [];
  });
}
