import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { changed, restore, takeImage } from "./image.ts";

let root: string;
let live: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "beads-ui-image-"));
  live = join(root, "live");
  await mkdir(join(live, "home", "eventsData"), { recursive: true });
  await writeFile(join(live, "home", "settings"), "as it was");
  await writeFile(join(live, "home", "eventsData", "one.evtq"), "an event");
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe("the image of a folder", () => {
  it("should leave bd's event files out when it copies and compares", async () => {
    const image = await takeImage(live, join(root, "copy"));
    await rm(join(live, "home", "eventsData", "one.evtq"));
    await writeFile(join(live, "home", "eventsData", "two.evtq"), "another event");

    expect(await readdir(join(root, "copy", "home"))).toEqual(["settings"]);
    expect(await changed(image, live)).toEqual([]);
  });

  it("should put changed, added and removed files back when it restores", async () => {
    await writeFile(join(live, "gone"), "comes back");
    const image = await takeImage(live, join(root, "copy"));
    await writeFile(join(live, "home", "settings"), "changed since");
    await writeFile(join(live, "added"), "goes away");
    await rm(join(live, "gone"));

    const paths = await changed(image, live);
    await restore(image, live, paths);

    expect(paths).toEqual(expect.arrayContaining(["added", "gone", join("home", "settings")]));
    expect(await readFile(join(live, "home", "settings"), "utf8")).toBe("as it was");
    expect((await readdir(live)).sort()).toEqual(["gone", "home"]);
    expect(await changed(image, live)).toEqual([]);
  });
});
