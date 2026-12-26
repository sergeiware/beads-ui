import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { SAME_ORIGIN_WRITE } from "./auth-env.ts";
import { answerApp, answerAt, decisionEndpoint, decisionPath } from "./fixtures/decision-answer.ts";

let app: Awaited<ReturnType<typeof answerApp>>;
const text = { item: decisionPath, kind: "text", value: "Use the morning window" };
const post = (input: object, headers: Record<string, string> = SAME_ORIGIN_WRITE) =>
  fetch(new URL(decisionEndpoint, app.url), {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });

async function starts() {
  const log = await readFile(join(app.dir, "calls.jsonl"), "utf8").catch(() => "");
  return log
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as string[])
    .filter(([verb]) => verb === "answer");
}

beforeEach(async () => {
  app = await answerApp();
});
afterEach(async () => {
  await app.close();
});

it.each(["choice", "question", "text"])(
  "should route a %s through the CLI using server-owned context",
  async (kind) => {
    const value = "-$value `as typed`";
    const input =
      kind === "choice"
        ? { item: decisionPath, kind, choices: [{ decision: "D-1", key: "a" }] }
        : { ...text, kind, value };
    const reply = await post({
      ...input,
      repo: "/untrusted",
      task: "other",
      session: "other",
      answeredBy: "other",
    });
    expect(reply.status).toBe(202);
    expect(await reply.json()).toMatchObject({
      workflowId: "decision-answer/sample",
      recipient: "release-owner@sample-host",
    });
    const [call] = await starts();
    expect(call).toEqual([
      "answer",
      "--decision-id",
      decisionPath,
      "--task-id",
      "sample-1",
      "--kind",
      kind,
      ...(kind === "choice"
        ? ["--value", expect.stringContaining("D-1: (a) Weekday morning")]
        : [`--value=${value}`]),
      "--answered-by",
      "Reviewer",
      "--at",
      answerAt,
      "--repo",
      join(app.dir, "task-checkout"),
      "--session",
      "release-owner@sample-host",
      "--owner",
      "release-owner@sample-host",
    ]);
    await app.write("status.json", {
      saved: true,
      sent_to_session: "release-owner@sample-host",
      delivery: "confirmed",
      task_status: "ready",
      store_published: true,
    });
    const progress = await fetch(
      new URL(`${decisionEndpoint}?item=${encodeURIComponent(decisionPath)}`, app.url),
    );
    expect(await progress.json()).toMatchObject({
      saved: true,
      task_status: "ready",
      store_published: true,
    });
  },
);

it("should refuse an unknown, non-decision, no-longer-open, or empty answer and invalid choices", async () => {
  expect((await post({ ...text, item: "/elsewhere.md" })).status).toBe(403);
  expect((await post({ ...text, value: "  " })).status).toBe(400);
  expect(
    (await post({ item: decisionPath, kind: "choice", choices: [{ decision: "D-1", key: "z" }] }))
      .status,
  ).toBe(400);
  await app.list([{ kind: "blocker" }]);
  expect((await post(text)).status).toBe(403);
  await app.list([{ status: "answered" }]);
  expect((await post(text)).status).toBe(403);
  expect(await starts()).toEqual([]);
});

it("should reject cross-origin and unauthorized writes", async () => {
  expect((await post(text, { ...SAME_ORIGIN_WRITE, "sec-fetch-site": "cross-site" })).status).toBe(
    403,
  );
  expect(
    (await post(text, { ...SAME_ORIGIN_WRITE, "tailscale-user-login": "other@example.com" }))
      .status,
  ).toBe(403);
  expect(await starts()).toEqual([]);
});

it("should report a failed command and retry without treating it as saved", async () => {
  await app.write("answer.exit", 1);
  expect((await post(text)).status).toBe(502);
  await app.write("answer.exit", 0);
  expect((await post(text)).status).toBe(202);
  expect(await starts()).toHaveLength(2);
});

it("should suppress concurrent and subsequent duplicate starts", async () => {
  const replies = await Promise.all([post(text), post(text)]);
  expect(replies.map((reply) => reply.status).sort()).toEqual([202, 409]);
  expect((await post(text)).status).toBe(409);
  expect(await starts()).toHaveLength(1);
});

it("should place a bare assignee using the server's existing session routing", async () => {
  app.setAssignee("release-owner");
  const reply = await post(text);
  expect(reply.status).toBe(202);
  expect(await reply.json()).toMatchObject({ recipient: "release-owner@sample-host" });
  expect((await starts())[0]?.slice(-4)).toEqual([
    "--session",
    "release-owner@sample-host",
    "--owner",
    "release-owner@sample-host",
  ]);
});

it("should leave the owner unset when the task has no assignee", async () => {
  app.setAssignee(undefined);
  const reply = await post(text);
  expect(reply.status).toBe(202);
  expect(await reply.json()).toMatchObject({ recipient: null });
  const [call] = await starts();
  expect(call?.slice(-2)).toEqual(["--session", "holder@sample-host"]);
  expect(call).not.toContain("--owner");
});

it("should use existing workflow progress to refuse a repeat before a local submission", async () => {
  await app.write("status.json", {
    saved: true,
    sent_to_session: "release-owner@sample-host",
    delivery: "confirmed",
    task_status: "ready",
    store_published: true,
  });
  expect((await post(text)).status).toBe(409);
  expect(await starts()).toEqual([]);
});

it("should read the configuration at call time and refuse when answering is unset", async () => {
  await app.configure(false);
  const review = await fetch(new URL("api/review", app.url));
  expect(await review.json()).toMatchObject({ answeringConfigured: false });
  expect((await post(text)).status).toBe(503);
  expect(await starts()).toEqual([]);
  await app.configure();
  expect((await post(text)).status).toBe(202);
});
