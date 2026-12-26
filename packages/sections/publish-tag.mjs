#!/usr/bin/env node
/**
 * Pushes the built package in `dist/` as a tag `sections-vX.Y.Z` whose commit holds nothing else,
 * so an app installs it from git. The version follows the newest tag: a `feat` commit since then
 * raises the minor part, a breaking one the major part, any other the patch part. Nothing is
 * pushed when the package equals the newest tag's.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  formatVersion,
  increment,
  messageLevel,
  parseVersion,
} from "../../scripts/plugin-version.mjs";

const PREFIX = "sections-v";
const FIRST = [0, 1, 0];
const SOURCE = "Source-commit: ";
/** What the package is built from. */
const PATHS = ["packages/sections", "packages/web-ui/src", "plugins/beads-ui/core/src"];

const dist = resolve(process.argv[2] ?? "dist");
const remote = process.argv[3] ?? "origin";
const scratch = mkdtempSync(join(tmpdir(), "sections-tag-"));
const env = { ...process.env, GIT_INDEX_FILE: join(scratch, "index") };
const git = (...args) => execFileSync("git", args, { encoding: "utf8", env }).trim();
const root = git("rev-parse", "--show-toplevel");

/** The package's files, and its package.json without the version. */
function contentOf(tree) {
  const files = git("ls-tree", "-r", "--full-tree", tree)
    .split("\n")
    .filter((line) => !line.endsWith("\tpackage.json"));
  const { version: _, ...rest } = JSON.parse(git("show", `${tree}:package.json`));
  return JSON.stringify([files, rest]);
}

function treeOf(version) {
  const path = join(dist, "package.json");
  const manifest = { ...JSON.parse(readFileSync(path, "utf8")), version };
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  git("--work-tree", dist, "add", "--all", "--force", ".");
  return git("write-tree");
}

function newestTag() {
  const [line] = git(
    "ls-remote",
    "--tags",
    "--refs",
    "--sort=-version:refname",
    remote,
    `${PREFIX}*`,
  )
    .split("\n")
    .filter((one) => one !== "");
  if (line === undefined) return undefined;
  const name = line.split("\trefs/tags/")[1];
  const version = parseVersion(name.slice(PREFIX.length));
  if (version === null) throw new Error(`${name} is not a version`);
  git("fetch", "--quiet", "--depth=1", remote, `refs/tags/${name}`);
  const message = git("show", "--no-patch", "--format=%B", "FETCH_HEAD");
  const source = message.split("\n").find((one) => one.startsWith(SOURCE));
  if (source === undefined) throw new Error(`${name} names no source commit`);
  return { name, version, content: contentOf("FETCH_HEAD"), source: source.slice(SOURCE.length) };
}

function nextVersion({ version, source }) {
  const log = git("-C", root, "log", "-z", "--format=%B", `${source}..HEAD`, "--", ...PATHS);
  const levels = log.split("\0").filter(Boolean).map(messageLevel);
  const level = ["major", "minor"].find((one) => levels.includes(one)) ?? "patch";
  return increment(version, level);
}

try {
  const newest = newestTag();
  if (newest !== undefined && contentOf(treeOf("0.0.0")) === newest.content) {
    process.stdout.write(`the package equals ${newest.name}\n`);
  } else {
    const version = formatVersion(newest === undefined ? FIRST : nextVersion(newest));
    const message = `App sections ${version}\n\n${SOURCE}${git("rev-parse", "HEAD")}`;
    const commit = git("commit-tree", treeOf(version), "-m", message);
    git("push", "--quiet", remote, `${commit}:refs/tags/${PREFIX}${version}`);
    process.stdout.write(`pushed ${PREFIX}${version}\n`);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
