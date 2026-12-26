import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Issue } from "@beads-ui/core";
import { AllowlistHealth } from "../../server/allowlist.ts";
import { createApp } from "../../server/app.ts";
import { AuthLayer, loadAuth } from "../../server/auth.ts";
import { readWebConfig } from "../../server/config.ts";
import type { ApiContext } from "../../server/routes.ts";
import { hostConfig, hostEnv } from "../auth-env.ts";

const fake = fileURLToPath(new URL("fake-held.mjs", import.meta.url));
export const decisionPath = "/held/sample/decision.md";
export const decisionEndpoint = "/api/dispatch/answer";
export const answerAt = "2026-10-01T12:00:00.000Z";

export async function answerApp(clientDir = "", items: Record<string, unknown>[] = [{}]) {
  const env = await hostEnv();
  const dir = env.configHome;
  const argv = JSON.stringify([process.execPath, fake, dir]);
  const review = `[review]\ncommand = ${argv}\n[dispatch]\nhost = "sample-host"`;
  const configure = (enabled = true) =>
    env.write(
      hostConfig({
        allowRepos: ["sample"],
        extra: enabled
          ? `${review}\n[decision_answer]\ncommand = ${argv}\ncwd = ${JSON.stringify(dir)}\nanswered_by = "Reviewer"`
          : review,
      }),
    );
  const write = (name: string, value: unknown) => writeFile(join(dir, name), JSON.stringify(value));
  const list = (rows: Record<string, unknown>[]) =>
    write("review.json", {
      schema: 1,
      fingerprint: "review",
      items: rows.map((row) => ({
        path: decisionPath,
        store: "sample",
        kind: "decision",
        status: "open",
        session: "holder@sample-host",
        task: "sample-1",
        title: "Choose a release window",
        ask: "When should the next release go out?",
        ...row,
      })),
    });
  await configure();
  await list(items);
  await mkdir(join(dir, "bodies"));
  for (const row of items) {
    const name =
      String(row.path ?? decisionPath)
        .split("/")
        .at(-1) ?? "";
    await writeFile(
      join(dir, "bodies", name),
      "The release team needs an answer before it can proceed.",
    );
  }
  await write("options.json", {
    version: 1,
    items: items.map((row) => ({
      item: row.path ?? decisionPath,
      kind: "decision",
      error: null,
      decisions: [
        {
          id: "D-1",
          title: "Release window",
          options: [
            { key: "a", label: "Weekday morning" },
            { key: "b", label: "Weekend" },
          ],
          recommended: "a",
          anchor: "release-window",
        },
      ],
    })),
  });
  await write("answer.json", { workflow_id: "decision-answer/sample" });
  const issue: Issue = {
    id: "sample-1",
    title: "Prepare the release",
    status: "blocked",
    priority: 2,
    metadata: {},
    createdAt: answerAt,
    updatedAt: answerAt,
    assignee: "release-owner@sample-host",
    type: "task",
    labels: [],
    dependencies: [],
  };
  const store = { path: join(dir, "task-checkout"), repository: "sample" };
  const ok = <T>(value: T) => ({ kind: "ok", value });
  const context = {
    repoRoot: dir,
    config: () => readWebConfig(dir, env.configEnv),
    stores: {
      open: async () => [
        {
          ...store,
          bd: {
            board: async () => ok([issue]),
            statuses: async () => ok([{ name: "blocked" }]),
            show: async () => ok(issue),
            comments: async () => ok([]),
          },
        },
      ],
      read: async () => ({ open: [store], startedIn: "sample" }),
    },
    allowlist: async () => ({ ok: true, repos: new Set(["sample"]), source: "test" }),
    health: new AllowlistHealth(),
    dispatches: { configEnv: env.configEnv, stateDir: env.stateDir },
    now: () => answerAt,
  } as unknown as ApiContext;
  const app = createApp({
    context,
    auth: new AuthLayer(await loadAuth(env.configEnv), Date.now),
    clientDir,
  });
  const server = createServer(app.handle).listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  return {
    dir,
    port,
    url: `http://127.0.0.1:${port}/`,
    write,
    configure,
    list,
    setAssignee: (assignee: string | undefined) => {
      if (assignee === undefined) delete issue.assignee;
      else issue.assignee = assignee;
    },
    close: async () => {
      app.closeStreams();
      const closed = once(server, "close");
      server.close();
      await closed;
      await app.settled();
      await env.remove();
    },
  };
}
