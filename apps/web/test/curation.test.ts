import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { curationShown, type Issue } from "@beads-ui/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type RunningServer, startServer } from "../server/server.ts";
import {
  type HostEnv,
  hostConfig,
  hostEnv,
  repoName,
  SAME_ORIGIN_WRITE,
  send,
} from "./auth-env.ts";
import { scriptedBd, shQuote } from "./host-stores.ts";
import { createStore, type TestStore } from "./store.ts";

let store: TestStore;
let env: HostEnv;
let clientDir: string;
let suggestions: string;
let server: RunningServer;
const cleanup: (() => Promise<void>)[] = [];

beforeAll(async () => {
  store = await createStore("curation");
  env = await hostEnv();
  suggestions = join(env.configHome, "suggestions");
  await env.write(
    hostConfig({
      allowRepos: [repoName(store.dir)],
      extra: `[curation]\nsuggestions = "${suggestions}"\n`,
    }),
  );
  clientDir = join(env.configHome, "client");
  await mkdir(clientDir);
  await writeFile(join(clientDir, "index.html"), "<!doctype html><title>beads-ui client</title>");
  server = await startServer({ repoRoot: store.dir, port: 0, clientDir, configEnv: env.configEnv });
});

afterAll(async () => {
  for (const step of cleanup.splice(0).reverse()) await step();
  await server?.close();
  await store?.remove();
  await env?.remove();
});

const finding = (kind: string, key: string) => ({
  kind,
  target: { store: "garden", key },
  score: 0.9,
  detail: "invented",
});

async function flagged(title: string, extra: object) {
  const id = await store.create(title);
  const block = {
    schema: "curation/1",
    findings: [],
    proposals: [],
    history: [],
    dismissed: [],
    ...extra,
  };
  await store.bd(
    "update",
    id,
    `--metadata=${JSON.stringify({ curation: block, rank: "a0" })}`,
    "--add-label=curation:review",
  );
  return id;
}

async function read(id: string, from = server): Promise<Issue> {
  const reply = await send(from, `/api/issues/${id}`);
  expect(reply.status).toBe(200);
  return (reply.json() as { issue: Issue }).issue;
}

const post = (id: string, body: unknown, to = server) =>
  send(to, `/api/issues/${id}/curation`, {
    method: "POST",
    headers: SAME_ORIGIN_WRITE,
    body: JSON.stringify(body),
  });

/** A server whose bd runs `script` first, once, when its arguments start with `verb`. */
async function serverWithBd(verb: string, script: string) {
  const flag = join(env.configHome, `ran-${cleanup.length}`);
  const bd = await scriptedBd(
    [
      `if [ "$1" = ${shQuote(verb)} ] && [ ! -e ${shQuote(flag)} ]; then`,
      `  touch ${shQuote(flag)}`,
      `  ${script}`,
      "fi",
    ].join("\n"),
  );
  cleanup.push(bd.remove);
  const racing = await startServer({
    repoRoot: store.dir,
    port: 0,
    clientDir,
    configEnv: env.configEnv,
    bdEnv: bd.env,
  });
  cleanup.push(racing.close);
  return racing;
}

const curation = (issue: Issue) => issue.metadata.curation as Record<string, unknown[]>;
const linksOf = (issue: Issue) => issue.dependencies.map(({ type, id }) => `${type} ${id}`);

describe("GET /api/curation", () => {
  it("should list open issues flagged for curation and leave closed ones out", async () => {
    const other = await store.create("Another bed");
    const open = await flagged("Flagged bed", { findings: [finding("near_duplicate", other)] });
    const closed = await flagged("Closed bed", { findings: [finding("near_duplicate", other)] });
    await store.bd("close", closed, "--reason=done: planted");

    const reply = await send(server, "/api/curation");

    const ids = (reply.json() as { tasks: { issue: Issue }[] }).tasks.map(({ issue }) => issue.id);
    expect(ids).toContain(open);
    expect(ids).not.toContain(closed);
    expect(ids).not.toContain(other);
  });
});

describe("POST /api/issues/:id/curation", () => {
  it("should link the target, record the decision and drop the label when a finding is approved", async () => {
    const other = await store.create("Water the moss");
    const id = await flagged("Water the ferns", { findings: [finding("near_duplicate", other)] });
    const { kind, target } = finding("near_duplicate", other);

    const reply = await post(id, {
      shown: curationShown(await read(id)),
      action: "approve",
      subject: { finding: { kind, target } },
      note: "same plants",
    });

    expect(reply.json()).toEqual({ id, action: "approve", settled: true });
    const now = await read(id);
    expect(linksOf(now)).toEqual([`relates-to ${other}`]);
    expect(now.labels).not.toContain("curation:review");
    expect(now.metadata.rank).toBe("a0");
    expect(curation(now)).toMatchObject({
      findings: [],
      dismissed: [{ kind, target, actor: "human:owner" }],
      history: [{ action: "approve", target, rationale: "same plants" }],
    });
  });

  it("should move the parent and record the decision when a reparent is confirmed", async () => {
    const before = await store.create("Old bed");
    const after = await store.create("New bed");
    const id = await flagged("Move the ferns", { findings: [finding("suggested_parent", after)] });
    await store.bd("update", id, `--parent=${before}`);
    const { kind, target } = finding("suggested_parent", after);

    const reply = await post(id, {
      shown: curationShown(await read(id)),
      action: "reparent",
      subject: { finding: { kind, target } },
      from: before,
      to: after,
    });

    expect(reply.status).toBe(200);
    const now = await read(id);
    expect(now.parent).toBe(after);
    expect(curation(now).history).toMatchObject([{ action: "reparent", target }]);
  });

  it("should write nothing and name the fields when the task changed since the card was read", async () => {
    const other = await store.create("Water the ivy");
    const id = await flagged("Water the palms", { findings: [finding("near_duplicate", other)] });
    const shown = curationShown(await read(id));
    await store.bd("update", id, "--title=Water every palm", "--priority=1");
    const changed = await read(id);
    const { kind, target } = finding("near_duplicate", other);

    const reply = await post(id, {
      shown,
      action: "reject",
      subject: { finding: { kind, target } },
    });

    expect(reply.status).toBe(409);
    expect(reply.json()).toMatchObject({
      error: { kind: "stale", message: expect.stringContaining("title, priority") },
      changed: ["title", "priority"],
    });
    expect(await read(id)).toEqual(changed);
  });

  it("should write nothing when the task changes between the server's read and its write", async () => {
    const other = await store.create("Water the reeds");
    const id = await flagged("Water the lilies", { findings: [finding("near_duplicate", other)] });
    const racing = await serverWithBd(
      "update",
      `"$REAL" update ${shQuote(id)} --title=Moved >/dev/null 2>&1`,
    );
    const { kind, target } = finding("near_duplicate", other);

    const reply = await post(
      id,
      {
        shown: curationShown(await read(id)),
        action: "approve",
        subject: { finding: { kind, target } },
      },
      racing,
    );

    expect(reply.status).toBe(409);
    expect(reply.json()).toMatchObject({ changed: ["title"] });
    const now = await read(id);
    expect(now.title).toBe("Moved");
    expect(linksOf(now)).toEqual([]);
    expect(curation(now).history).toEqual([]);
  });

  it("should take the decision back when its link cannot be written", async () => {
    const other = await store.create("Water the herbs");
    const id = await flagged("Water the mint", { findings: [finding("near_duplicate", other)] });
    const refusing = await serverWithBd("dep", 'echo "no edge today" >&2; exit 1');
    const before = await read(id);
    const { kind, target } = finding("near_duplicate", other);

    const reply = await post(
      id,
      { shown: curationShown(before), action: "approve", subject: { finding: { kind, target } } },
      refusing,
    );

    expect(reply.status).toBe(502);
    expect(reply.json()).toMatchObject({
      error: { message: expect.stringContaining("The decision was taken back") },
    });
    expect(curationShown(await read(id))).toEqual(curationShown(before));
  });

  it("should refuse a target that is not in the store before anything is written", async () => {
    const id = await flagged("Water the cacti", {
      findings: [finding("suggested_relates_to", "nowhere-1")],
    });
    const before = await read(id);
    const { kind, target } = finding("suggested_relates_to", "nowhere-1");

    const reply = await post(id, {
      shown: curationShown(before),
      action: "approve",
      subject: { finding: { kind, target } },
    });

    expect(reply.status).toBe(404);
    expect(await read(id)).toEqual(before);
  });

  it("should refuse a body that names no action or subject", async () => {
    const id = await flagged("Water the oaks", {});
    expect((await post(id, { action: "approve" })).status).toBe(400);
    expect(
      (await post(id, { shown: {}, action: "close", subject: { proposal: "p" } })).status,
    ).toBe(400);
    expect((await post(id, { shown: {}, action: "approve", subject: {} })).status).toBe(400);
  });
});

describe("a suggestion file", () => {
  const suggest = async (...lines: (object | string)[]) => {
    await mkdir(suggestions, { recursive: true });
    await writeFile(
      join(suggestions, `${repoName(store.dir).split("/").pop()}.jsonl`),
      lines.map((line) => (typeof line === "string" ? line : JSON.stringify(line))).join("\n"),
    );
  };
  const suggestion = (task: string, extra: object = {}) => ({
    schema: "curation-suggestion/1",
    id: `close-${task}`,
    store: "garden",
    task,
    task_updated_at: "2099-01-01T00:00:00Z",
    kind: "close",
    target: null,
    payload: {},
    rationale: "Nobody waters it.",
    proposed_by: "ai:curation-pass",
    proposed_at: "2026-10-03T00:00:00Z",
    ...extra,
  });
  const card = async (id: string, from = server) =>
    ((await send(from, `/api/issues/${id}/curation`)).json() as { issue: Issue }).issue;

  it("should list a task that only the file names, and report a bad line", async () => {
    const id = await store.create("Dry bed");
    await suggest("{", suggestion(id));

    const reply = await send(server, "/api/curation");

    const { tasks, failures } = reply.json() as {
      tasks: { issue: Issue }[];
      failures: { detail?: string }[];
    };
    expect(tasks.map(({ issue }) => issue.id)).toContain(id);
    expect(failures.map(({ detail }) => detail)).toEqual(["line 1: not JSON"]);
    expect((await read(id)).metadata.curation).toBeUndefined();
  });

  it("should close the task with the reason and hide the suggestion", async () => {
    const id = await store.create("Bed to close");
    await suggest(suggestion(id));

    const reply = await post(id, {
      shown: curationShown(await card(id)),
      action: "approve",
      subject: { proposal: `close-${id}` },
      note: "stale: The bed is gone",
    });

    expect(reply.status).toBe(200);
    const now = await card(id);
    expect(now.status).toBe("closed");
    expect(curation(now).proposals).toMatchObject([{ id: `close-${id}`, state: "approved" }]);
    expect(curation(now).history).toMatchObject([
      { action: "approve", rationale: "stale: The bed is gone" },
    ]);
  });

  it("should write nothing when the reason names no class", async () => {
    const id = await store.create("Bed without a class");
    await suggest(suggestion(id));
    const before = await read(id);

    const reply = await post(id, {
      shown: curationShown(await card(id)),
      action: "approve",
      subject: { proposal: `close-${id}` },
      note: "The bed is gone",
    });

    expect(reply.status).toBe(400);
    expect(JSON.stringify(reply.json())).toContain("Valid classes are");
    expect(await read(id)).toEqual(before);
  });

  it("should take the decision back when bd refuses the close", async () => {
    const id = await store.create("Bed that stays");
    await suggest(suggestion(id));
    const refusing = await serverWithBd("close", "echo no >&2; exit 1");

    const reply = await post(
      id,
      {
        shown: curationShown(await card(id, refusing)),
        action: "approve",
        subject: { proposal: `close-${id}` },
        note: "stale: The bed is gone",
      },
      refusing,
    );

    expect(reply.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(reply.json())).toContain("taken back");
    const now = await card(id);
    expect(now.status).toBe("open");
    expect(curation(now).proposals).toMatchObject([{ id: `close-${id}`, state: "open" }]);
  });
});
