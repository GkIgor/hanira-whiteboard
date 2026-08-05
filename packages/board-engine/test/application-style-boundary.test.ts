import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const APP_SRC_DIR = join(process.cwd(), "apps/desktop/src/app");
const LOCAL_COLOR_PATTERN = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;

test("Angular component styles use Hanira tokens instead of local raw colors", () => {
  const offenders = collectCssFiles(APP_SRC_DIR).filter((filePath) =>
    LOCAL_COLOR_PATTERN.test(readFileSync(filePath, "utf8")),
  );

  assert.deepEqual(offenders, []);
});

function collectCssFiles(directory: string): readonly string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      return collectCssFiles(fullPath);
    }

    return fullPath.endsWith(".css") ? [fullPath] : [];
  });
}
