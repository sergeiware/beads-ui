import { cp, lstat, mkdir, readdir, rename, rm } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";

const COPY = { recursive: true, verbatimSymlinks: true } as const;

/** bd's event queue: files that a background process removes at any time. */
const EVENTS = "eventsData";
const kept = (path: string) => !path.split(sep).includes(EVENTS);

interface Entry {
  dir: boolean;
  size: number;
  mtimeMs: number;
}

/** A folder as it was: its copy, and what was in it. */
export interface Image {
  copy: string;
  seen: Map<string, Entry>;
}

async function tree(root: string): Promise<Map<string, Entry>> {
  const entries = new Map<string, Entry>();
  for (const found of await readdir(root, { recursive: true, withFileTypes: true })) {
    const path = join(found.parentPath, found.name);
    if (!kept(relative(root, path))) continue;
    const info = await lstat(path).catch(() => undefined);
    if (info === undefined) continue;
    entries.set(relative(root, path), {
      dir: info.isDirectory(),
      size: info.size,
      mtimeMs: info.mtimeMs,
    });
  }
  return entries;
}

/** Copies `live` to `copy`. */
export async function takeImage(live: string, copy: string): Promise<Image> {
  const seen = await tree(live);
  await cp(live, copy, { ...COPY, filter: (source) => kept(relative(live, source)) });
  return { copy, seen };
}

/** The paths of `live` that differ from the image. */
export async function changed(image: Image, live: string): Promise<string[]> {
  const now = await tree(live);
  const paths: string[] = [];
  for (const [path, entry] of now) {
    const before = image.seen.get(path);
    const same =
      before !== undefined &&
      before.dir === entry.dir &&
      (entry.dir || (before.size === entry.size && before.mtimeMs === entry.mtimeMs));
    if (!same) paths.push(path);
  }
  for (const path of image.seen.keys()) if (!now.has(path)) paths.push(path);
  return paths;
}

/** Puts `paths` of `live` back as the image has them. */
export async function restore(image: Image, live: string, paths: readonly string[]): Promise<void> {
  for (const path of [...paths].sort((a, b) => b.length - a.length)) {
    if (!image.seen.has(path)) await rm(join(live, path), { recursive: true, force: true });
  }
  for (const path of [...paths].sort((a, b) => a.length - b.length)) {
    const entry = image.seen.get(path);
    if (entry === undefined) continue;
    const target = join(live, path);
    if (entry.dir) {
      await mkdir(target, { recursive: true });
      continue;
    }
    await mkdir(dirname(target), { recursive: true });
    if ((await lstat(target).catch(() => undefined))?.isDirectory()) {
      await rm(target, { recursive: true, force: true });
    }
    const next = `${target}.pristine-${process.pid}`;
    await cp(join(image.copy, path), next, COPY);
    await rename(next, target);
  }
  image.seen = await tree(live);
}
