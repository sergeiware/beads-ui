import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { AllowlistHealth } from "../server/allowlist.ts";
import { DISPATCH_ROUTES } from "../server/dispatch.ts";
import type { ApiContext } from "../server/routes.ts";
import { hostEnv } from "./auth-env.ts";

it("should read triage on the Review route and leave malformed headers unset", async () => {
  const env = await hostEnv();
  try {
    const held = fileURLToPath(new URL("./fixtures/fake-held.mjs", import.meta.url));
    await env.write(
      `[review]\ncommand = ${JSON.stringify([process.execPath, held, env.configHome])}\n`,
    );
    const row = (path: string, decisions: unknown[]) => ({
      path,
      store: "work",
      kind: "decision",
      status: "open",
      session: "holder",
      decisions,
    });
    await writeFile(
      join(env.configHome, "review.json"),
      JSON.stringify({
        schema: 1,
        fingerprint: "triage",
        items: [
          row("triaged.md", [
            { id: "D-1", triage: { cost_of_delay: "high", answer_effort: "one-word" } },
            { id: "D-2", triage: { cost_of_delay: "low", answer_effort: "read" } },
          ]),
          row("malformed.md", [
            {
              id: "D-1",
              triage: null,
              triage_diagnostics: [{ field: "answer-effort", problem: "invalid value" }],
            },
            { id: "D-2", triage: { cost_of_delay: "urgent", answer_effort: "hours" } },
          ]),
        ],
      }),
    );
    await writeFile(join(env.configHome, "options.json"), '{"version":1,"items":[]}');
    const context = {
      stores: {
        open: async () => [
          { repository: "work", bd: { board: async () => ({ kind: "ok", value: [] }) } },
        ],
      },
      allowlist: async () => ({ ok: true, repos: new Set(["work"]), source: "test" }),
      health: new AllowlistHealth(),
      dispatches: { configEnv: env.configEnv },
      now: () => "2026-11-09T12:00:00Z",
    } as unknown as ApiContext;
    const route = DISPATCH_ROUTES.find(({ path }) => path === "/api/review");
    if (route === undefined) throw new Error("Review route is missing");
    const reply = await route.handle(
      {
        params: {},
        query: new URLSearchParams(),
        body: undefined,
        caller: { kind: "browser", identity: undefined },
      },
      context,
    );
    expect(reply.status).toBe(200);
    const { held: review } = reply.body as {
      held: {
        state: string;
        rows: { item: { path: string; costOfDelay?: string; answerEffort?: string } }[];
      };
    };
    expect(review).toMatchObject({ state: "ok" });
    expect(review.rows.map(({ item }) => [item.path, item.costOfDelay, item.answerEffort])).toEqual(
      [
        ["triaged.md", "high", "read"],
        ["malformed.md", undefined, undefined],
      ],
    );
  } finally {
    await env.remove();
  }
});
