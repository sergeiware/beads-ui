import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { budget } from "../../../scripts/time-scale.mjs";
import { HeadsFeed } from "../server/heads-feed.ts";
import type { OpenStore, StoreRegistry } from "../server/registry.ts";
import { readStoreBoard } from "../server/routes.ts";

const dispose: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of dispose.splice(0).reverse()) await close();
});

const INTERVAL_MS = 10;

/** Two stores on one Dolt server, counting every bd call the feed and the readers make. */
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "board-reads-"));
  dispose.push(() => rm(root, { recursive: true }));
  let time = Date.now();
  const heads: Record<string, string> = { one: "h1:w1", two: "h1:w1" };
  const calls = { heads: 0, statuses: { one: 0, two: 0 }, board: { one: 0, two: 0 } };
  const open: OpenStore[] = [];
  for (const name of ["one", "two"] as const) {
    const path = join(root, name);
    await mkdir(join(path, ".beads"), { recursive: true });
    await writeFile(
      join(path, ".beads", "metadata.json"),
      JSON.stringify({ dolt_mode: "server", dolt_database: name, dolt_server_port: 1 }),
    );
    open.push({
      path,
      repository: name,
      bd: {
        heads: async (databases: string[]) => {
          calls.heads += 1;
          return { kind: "ok", value: databases.map((database) => heads[database]) };
        },
        statuses: async () => {
          calls.statuses[name] += 1;
          return { kind: "ok", value: [] };
        },
        board: async () => {
          calls.board[name] += 1;
          return { kind: "ok", value: [] };
        },
      },
    } as unknown as OpenStore);
  }
  const feed = new HeadsFeed({
    stores: { open: async () => open } as StoreRegistry,
    read: readStoreBoard,
    keep: (board) => board.ok,
    intervalMs: async () => INTERVAL_MS,
    clock: () => time,
  });
  feed.start();
  dispose.push(() => feed.stop());
  return {
    feed,
    calls,
    readAll: () => Promise.all(open.map((store) => feed.read(store, true))),
    move: (name: "one" | "two", head: string) => {
      heads[name] = head;
    },
    advance: (ms: number) => {
      time += ms;
    },
  };
}

const pause = () => new Promise((resolve) => setTimeout(resolve, INTERVAL_MS * 10));

it("should start no bd while nobody is watching or asking", async () => {
  const app = await fixture();
  await pause();
  expect(app.calls).toEqual({ heads: 0, statuses: { one: 0, two: 0 }, board: { one: 0, two: 0 } });
});

it("should read each store once however many pages load, reload and ask at once", async () => {
  const app = await fixture();
  for (let load = 0; load < 5; load += 1) {
    const close = app.feed.subscribe(() => undefined);
    await Promise.all([app.readAll(), app.readAll(), app.readAll()]);
    close();
    app.advance(60_000);
  }
  expect(app.calls.board).toEqual({ one: 1, two: 1 });
  expect(app.calls.statuses).toEqual({ one: 1, two: 1 });
});

it("should read only the store a write moved", async () => {
  const app = await fixture();
  await app.readAll();
  app.move("two", "h1:w2");
  app.feed.forget();
  await app.readAll();
  expect(app.calls.board).toEqual({ one: 1, two: 2 });
});

it("should push a change within seconds and share the feed's read of it with the pages", async () => {
  const app = await fixture();
  const events: unknown[] = [];
  const close = app.feed.subscribe((event) => events.push(event));
  dispose.push(async () => close());
  await app.readAll();
  await app.feed.poll();
  app.move("one", "h2:w2");
  await vi.waitFor(() => expect(events).toHaveLength(1), { timeout: budget(5_000) });
  expect(events[0]).toMatchObject({ type: "change", data: { stores: ["one"] } });
  await Promise.all([app.readAll(), app.readAll()]);
  expect(app.calls.board).toEqual({ one: 2, two: 1 });
});
