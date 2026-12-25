import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const select = (...paths) => {
  const run = spawnSync(process.execPath, ["scripts/select-e2e.mjs", "--list", ...paths], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim().split("\n");
};
const SMOKE = ["board.spec.ts"];

test("should run only the smoke specs when no area matches the change", () => {
  assert.deepEqual(select("package.json"), SMOKE);
});

test("should add an area's specs when a file of that area changes", () => {
  assert.deepEqual(select("packages/web-ui/src/Analytics.tsx"), ["analytics.spec.ts", ...SMOKE]);
});

test("should run a spec when the spec itself changes", () => {
  assert.deepEqual(select("apps/web/e2e/run.spec.ts"), [...SMOKE, "run.spec.ts"]);
});

test("should name only specs that exist when the selection table is read", () => {
  const { smoke, areas } = JSON.parse(readFileSync(`${root}apps/web/e2e/selection.json`, "utf8"));
  for (const spec of [...smoke, ...areas.flatMap((area) => area.specs)]) {
    assert.ok(existsSync(`${root}apps/web/e2e/${spec}`), spec);
  }
});
