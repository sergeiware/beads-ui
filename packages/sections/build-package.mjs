#!/usr/bin/env node
/**
 * Finishes `dist/` as a package another app can install: type declarations that name no workspace
 * package, one style sheet with the defaults the sections need, and a package.json without this
 * workspace's scripts.
 */
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultStyles } from "./default-styles.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const dist = join(here, "dist");
const read = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));

const CORE = join(dist, "types", "plugins", "beads-ui", "core", "src", "index.js");
const ENTRY = "types/packages/sections/src/index.d.ts";

function rewriteTypes(folder) {
  for (const name of readdirSync(folder, { recursive: true })) {
    if (!name.endsWith(".d.ts")) continue;
    const path = join(folder, name);
    const core = relative(dirname(path), CORE).split(sep).join("/");
    const text = read(path)
      .replace(
        /(["'])@beads-ui\/core\1/g,
        JSON.stringify(core.startsWith(".") ? core : `./${core}`),
      )
      .replace(/((?:from|import)\s*\(?\s*["']\.[^"']*)\.tsx?(["'])/g, "$1.js$2");
    if (text.includes("@beads-ui/")) throw new Error(`${name} still names a workspace package`);
    writeFileSync(path, text);
  }
}

rewriteTypes(join(dist, "types"));

const sections = read(join(here, "src", "sections.css"));
const shared = ["theme.css", "web-ui.css"].map((name) =>
  read(join(root, "packages", "web-ui", "src", name)),
);
writeFileSync(join(dist, "sections.css"), `${defaultStyles(sections, shared)}\n${sections}`);

const own = json(join(here, "package.json"));
const react = `^${own.dependencies.react.split(".")[0]}.0.0`;
writeFileSync(
  join(dist, "package.json"),
  `${JSON.stringify(
    {
      name: own.name,
      version: own.version,
      description: "Page sections that several apps show from one source.",
      license: "MIT",
      repository: "github:sergeiware/beads-ui",
      type: "module",
      sideEffects: ["*.css"],
      types: `./${ENTRY}`,
      exports: {
        ".": { types: `./${ENTRY}`, import: "./index.js" },
        "./sections.css": "./sections.css",
      },
      peerDependencies: { react, "react-dom": react },
    },
    null,
    2,
  )}\n`,
);
copyFileSync(join(here, "README.md"), join(dist, "README.md"));
copyFileSync(join(root, "LICENSE"), join(dist, "LICENSE"));
