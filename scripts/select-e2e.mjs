#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("..", import.meta.url));
const E2E = "apps/web/e2e/";
const { values, positionals } = parseArgs({
  options: { list: { type: "boolean", short: "l" } },
  allowPositionals: true,
});

const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });

function pushedPaths() {
  const base = git("merge-base", "origin/main", "HEAD");
  if (base.status !== 0) return [];
  const diff = git("diff", "--name-only", "--no-renames", base.stdout.trim(), "HEAD");
  if (diff.status !== 0) throw new Error(`git diff failed: ${diff.stderr.trim()}`);
  return diff.stdout.split("\n").filter(Boolean);
}

const paths = positionals.length ? positionals : pushedPaths();
const { smoke, areas } = JSON.parse(readFileSync(`${root}${E2E}selection.json`, "utf8"));
const selected = new Set(smoke);
for (const path of paths) {
  if (path.startsWith(E2E) && path.endsWith(".spec.ts")) {
    const spec = path.slice(E2E.length);
    if (existsSync(`${root}${path}`)) selected.add(spec);
    continue;
  }
  if (path.startsWith("docs/") || path.endsWith(".md")) continue;
  for (const area of areas) {
    if (new RegExp(area.match, "i").test(path)) for (const spec of area.specs) selected.add(spec);
  }
}

const specs = [...selected].sort();
if (values.list) {
  process.stdout.write(`${specs.join("\n")}\n`);
  process.exit(0);
}
console.log(`select-e2e: ${specs.join(" ")}`);
console.log("select-e2e: the other specs are left to the scheduled full run");
const run = spawnSync(
  "npm",
  ["run", "test:e2e", "-w", "apps/web", "--", ...specs.map((spec) => `/${spec}`)],
  {
    cwd: root,
    stdio: "inherit",
  },
);
if (run.error) throw run.error;
process.exit(run.status ?? 1);
