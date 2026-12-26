// @vitest-environment node
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { budget } from "../../../scripts/time-scale.mjs";

const run = promisify(execFile);
const here = join(import.meta.dirname, "..");
const modules = join(here, "../../node_modules");
const dist = join(here, "dist");

let scratch: string;

beforeAll(async () => {
  scratch = await realpath(await mkdtemp(join(tmpdir(), "app-sections-")));
  await run("npm", ["run", "build"], { cwd: here });
}, budget(60_000));

afterAll(() => rm(scratch, { recursive: true, force: true }));

describe("the built package in an app outside this workspace", () => {
  let app: string;

  beforeAll(async () => {
    app = join(scratch, "app");
    await mkdir(join(app, "node_modules", "@sergeiwallace"), { recursive: true });
    await mkdir(join(app, "node_modules", "@types"));
    await cp(dist, join(app, "node_modules", "@sergeiwallace", "app-sections"), {
      recursive: true,
    });
    for (const name of ["react", "react-dom", "scheduler", "@types/react", "csstype"]) {
      await symlink(join(modules, name), join(app, "node_modules", name));
    }
    await writeFile(join(app, "package.json"), JSON.stringify({ type: "module" }));
  });

  it("should render the section with the data the app passes in", async () => {
    await writeFile(
      join(app, "render.js"),
      `import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { CurationReview } from "@sergeiwallace/app-sections";
const never = () => new Promise(() => {});
const source = { list: never, read: never, decide: never };
process.stdout.write(renderToString(createElement(CurationReview, { source })));
`,
    );
    const { stdout } = await run(process.execPath, ["render.js"], { cwd: app });
    expect(stdout).toContain("Curation suggestions");
    expect(stdout).toContain("Reading the suggestions");
  });

  it(
    "should give the app types that it can check without this workspace",
    async () => {
      await writeFile(
        join(app, "use.ts"),
        `import type { CurationRow, CurationSource } from "@sergeiwallace/app-sections";
export const titleOf = (row: CurationRow): string => row.issue.title;
export const wrong = (row: CurationRow): number => row.issue.title;
export type Source = CurationSource;
`,
      );
      const flags = ["--noEmit", "--strict", "--module", "esnext", "--moduleResolution", "bundler"];
      const checked = run(
        process.execPath,
        [join(modules, "typescript", "bin", "tsc"), ...flags, "--target", "es2023", "use.ts"],
        { cwd: app },
      );
      const { stdout } = await checked.then(
        () => ({ stdout: "" }),
        (error: { stdout: string }) => error,
      );
      expect(stdout.trim().split("\n")).toEqual([
        expect.stringMatching(/^use\.ts\(3,.*'string' is not assignable to type 'number'/),
      ]);
    },
    budget(30_000),
  );

  it("should set every variable its style sheet reads, for the app to override", async () => {
    const css = await readFile(join(dist, "sections.css"), "utf8");
    const all = (pattern: RegExp) => new Set([...css.matchAll(pattern)].map(([, name]) => name));
    const read = all(/var\((--bu-[a-z0-9-]+)/g);
    expect(all(/^\s*(--bu-[a-z0-9-]+):/gm)).toEqual(read);
    expect(css).toMatch(/^:where\(:root\) \{/);
    expect(css).toContain(":where(.bu-button)");
  });
});

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "Garden",
  GIT_AUTHOR_EMAIL: "garden@example.com",
  GIT_COMMITTER_NAME: "Garden",
  GIT_COMMITTER_EMAIL: "garden@example.com",
};

describe("the tag an app installs from", () => {
  let repo: string;
  let built: string;
  const git = async (...args: string[]) =>
    (await run("git", args, { cwd: repo, env })).stdout.trim();
  const commit = async (subject: string) => {
    await mkdir(join(repo, "packages", "sections"), { recursive: true });
    await writeFile(join(repo, "packages", "sections", "source"), subject);
    await git("add", "--all");
    await git("commit", "--quiet", "--no-verify", "-m", subject);
  };
  const publish = async () =>
    (
      await run(process.execPath, [join(here, "publish-tag.mjs"), built], {
        cwd: join(repo, "packages", "sections"),
        env,
      })
    ).stdout.trim();

  beforeAll(async () => {
    const remote = join(scratch, "remote.git");
    repo = join(scratch, "repo");
    built = join(scratch, "built");
    await run("git", ["init", "--quiet", "--bare", remote]);
    await run("git", ["init", "--quiet", repo]);
    await git("remote", "add", "origin", remote);
    await cp(dist, built, { recursive: true });
  });

  it(
    "should hold only the package, and move on only when the package changed",
    async () => {
      await commit("feat: the first section");
      expect(await publish()).toBe("pushed sections-v0.1.0");
      await commit("docs: say more");
      expect(await publish()).toBe("the package equals sections-v0.1.0");

      await writeFile(join(built, "index.js"), "export {};\n");
      await commit("fix: a smaller card");
      expect(await publish()).toBe("pushed sections-v0.1.1");

      await writeFile(join(built, "index.js"), "export const two = 2;\n");
      await commit("feat: a second section");
      await commit("fix: its title");
      expect(await publish()).toBe("pushed sections-v0.2.0");

      await git("fetch", "--quiet", "--tags", "origin");
      const files = (await git("ls-tree", "-r", "--name-only", "sections-v0.1.0")).split("\n");
      expect(files.filter((name) => !/^types\/.+\.d\.ts$/.test(name)).sort()).toEqual([
        "LICENSE",
        "README.md",
        "index.js",
        "package.json",
        "sections.css",
      ]);
      expect(files).toContain("types/packages/sections/src/index.d.ts");
      expect(await git("show", "sections-v0.1.1:index.js")).toBe("export {};");
      expect(JSON.parse(await git("show", "sections-v0.2.0:package.json"))).toMatchObject({
        name: "@sergeiwallace/app-sections",
        version: "0.2.0",
      });
    },
    budget(30_000),
  );
});
