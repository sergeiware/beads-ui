import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { createStore } from "../test/store.ts";
import { expect, serve, test, unbudgeted } from "./fixtures.ts";

const FAKE_HELD = fileURLToPath(new URL("../test/fixtures/fake-held.mjs", import.meta.url));
const SHOTS = process.env.REVIEW_SHOTS;

type Level = "high" | "medium" | "low" | null;

const entry = (repo: string, name: string, title: string, kind: string, level: Level, day = 9) => ({
  path: `/stores/held/docs/held/host-c/holder/2026/11/09/${name}.md`,
  relpath: `docs/held/host-c/holder/2026/11/09/${name}.md`,
  store: repo,
  kind,
  status: "open",
  selection: "current",
  session: "holder@host-c",
  machine: "host-c",
  task: "none",
  title,
  ask: `Answer: ${title}`,
  created_at: `2026-11-0${day}T10:00:00Z`,
  decisions:
    kind === "decision"
      ? [{ id: "D-1", triage: level === null ? null : { cost_of_delay: level } }]
      : [],
});

const DECISIONS = (repo: string) => [
  entry(repo, "untriaged", "Name the test lab", "decision", null, 1),
  entry(repo, "low", "Pick a chart palette", "decision", "low"),
  entry(repo, "high-new", "Rotate the signing key", "decision", "high", 8),
  entry(repo, "high-old", "Choose the staging window", "decision", "high", 3),
  entry(repo, "medium", "Set the retention period", "decision", "medium"),
  {
    ...entry(repo, "decider", "Question for the decider", "decision", "high"),
    decider: "other:decider",
    selection: "escalated",
  },
];
const RECORDS = (repo: string) => [
  entry(repo, "progress", "Weekly progress review", "progress-review", null),
  entry(repo, "status", "Lab access status", "blocker", null),
];

async function withReview(
  configHome: string,
  run: (app: {
    url: string;
    write(items: (repo: string) => unknown[], exit?: number): Promise<void>;
  }) => Promise<void>,
) {
  const { store, served, held } = await unbudgeted(async () => {
    const store = await createStore("e2e");
    const blockedId = await store.create("Blocked on the space", {
      status: "blocked",
      priority: 1,
    });
    await store.bd(
      "comments",
      "add",
      blockedId,
      "[blocked 2026-11-09T10:00:00Z] from: in_progress\nwhy: Waiting on owner\nwaits on: party:owner",
    );
    await store.create("Running work", { status: "in_progress", priority: 2 });
    const held = join(configHome, "held");
    await mkdir(join(held, "bodies"), { recursive: true });
    await writeFile(join(held, "options.json"), JSON.stringify({ version: 1, items: [] }));
    const served = await serve(store.dir, configHome, {
      extra: `[review]\ncommand = ${JSON.stringify([process.execPath, FAKE_HELD, held])}`,
    });
    return { store, served, held };
  });
  let reads = 0;
  const write = async (items: (repo: string) => unknown[], exit = 0) => {
    reads += 1;
    await writeFile(join(held, "review.exit"), String(exit));
    await writeFile(join(held, "review.stderr"), exit === 0 ? "" : "held: store unreadable\n");
    await writeFile(
      join(held, "review.json"),
      exit === 0
        ? JSON.stringify({
            schema: 1,
            fingerprint: `f${reads}`,
            host: "host-c",
            pair: ["host-c"],
            scope: "group",
            read_at: "2026-11-09T12:00:00Z",
            stores: {
              [basename(store.dir)]: { path: "/stores/held/docs/held", status: "ok", error: null },
            },
            items: items(basename(store.dir)),
          })
        : "",
    );
  };
  await run({ url: new URL("review", served.url).href, write });
  await served.stop();
  await store.remove();
}

async function shot(page: Page, name: string) {
  if (SHOTS === undefined) return;
  await page.screenshot({
    path: join(SHOTS, `${name}-${test.info().project.name}.png`),
    fullPage: true,
  });
}

async function showQueue(page: Page) {
  await page.locator(".bu-review-row").first().waitFor({ state: "attached" });
  const back = page.getByRole("button", { name: /Back to the list/ });
  if (await back.isVisible()) await back.click();
}

const titles = (page: Page, region: string) =>
  page.getByRole("region", { name: region, exact: true }).locator(".bu-review-title");

test("should list only the owner's decisions, costliest then oldest, and keep the rest aside", async ({
  configHome,
  page,
}) => {
  await withReview(configHome, async ({ url, write }) => {
    await write((repo) => [...RECORDS(repo), ...DECISIONS(repo)]);
    await page.goto(url);
    await showQueue(page);
    await expect(titles(page, "Answer")).toHaveText([
      "Choose the staging window",
      "Rotate the signing key",
      "Set the retention period",
      "Pick a chart palette",
      "Name the test lab",
    ]);
    await expect(page.getByText("Question for the decider")).toHaveCount(0);
    await expect(titles(page, "Documents").first()).toBeHidden();
    await expect(titles(page, "Prompt")).toBeHidden();
    await shot(page, "1-decisions");
    await page.getByText("Other documents and tasks (4)").click();
    await expect(titles(page, "Documents")).toHaveCount(2);
    await expect(titles(page, "Unblock")).toHaveText("Blocked on the space");
    await expect(titles(page, "Prompt")).toHaveText("Running work");
    await shot(page, "2-others-open");
    await page.getByRole("button", { name: /Running work/ }).click();
    await expect(page.getByRole("button", { name: "Write a prompt" })).toBeVisible();
    await shot(page, "3-other-item");
  });
});

test("should say nothing waits, then show an error and not that when a read fails", async ({
  configHome,
  page,
}) => {
  await withReview(configHome, async ({ url, write }) => {
    await write(RECORDS);
    await page.goto(url);
    await expect(page.getByText("Nothing waits on you.")).toBeVisible();
    await expect(titles(page, "Documents").first()).toBeHidden();
    await expect(page.locator(".bu-review-detail")).toBeHidden();
    await shot(page, "4-nothing-waits");
    await page.getByText("Other documents and tasks (4)").click();
    await showQueue(page);
    await page.getByRole("button", { name: /progress-review Weekly/ }).click();
    await expect(
      page.getByRole("heading", { name: "Weekly progress review", exact: true }),
    ).toBeVisible();
    await shot(page, "5-other-document");
  });

  await withReview(configHome, async ({ url, write }) => {
    await write(RECORDS, 3);
    await page.goto(url);
    await expect(page.getByRole("alert")).toContainText("held review could not be read (exit 3)");
    await expect(page.getByText("Nothing waits on you.")).toHaveCount(0);
    await shot(page, "6-held-read-failed");

    await page.route("**/api/review", (route) => route.abort());
    await page.reload();
    await expect(page.getByRole("alert")).toContainText("The review queue could not be read");
    await expect(page.getByText(/Nothing waits|nothing to review/)).toHaveCount(0);
    await shot(page, "7-queue-read-failed");
  });
});
