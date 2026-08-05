import test from "node:test";
import assert from "node:assert/strict";

import { resolveSelection } from "../src/index.ts";

test("selection model replaces, adds, toggles and subtracts deterministically", () => {
  assert.deepEqual(resolveSelection(["api"], ["db"], "replace"), ["db"]);
  assert.deepEqual(resolveSelection(["api"], ["db"], "add"), ["api", "db"]);
  assert.deepEqual(resolveSelection(["api", "db"], ["db", "cache"], "toggle"), [
    "api",
    "cache",
  ]);
  assert.deepEqual(resolveSelection(["api", "db"], ["api"], "subtract"), ["db"]);
});
