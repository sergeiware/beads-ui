import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { createStore, type TestStore } from "../test/store.ts";
import { budget } from "./budget.ts";
import { expect, serve, test, unbudgeted, unbudgetedStore } from "./fixtures.ts";

const FAKE_HELD = fileURLToPath(new URL("../test/fixtures/fake-held.mjs", import.meta.url));

interface ReviewApp {
  page: Page;
  store: TestStore;
  held: string;
  ids: { blocked: string; running: string };
}

/**
 * The two work-queue reads the Review view makes, the skill catalog and the session registry, from
 * a stand-in queue; dispatch records stay in the local store (`[dispatch] record = "local"`).
 */
async function startQueue(): Promise<{ url: string; server: Server }> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://queue").pathname;
    const body =
      path === "/api/queue/skills"
        ? [
            { name: "implement", source: "installed" },
            { name: "beads-task", source: "builtin" },
          ]
        : path === "/api/queue/sessions"
          ? [{ id: "worker@host-b", machine: "host-b", name: "worker", state: "active" }]
          : undefined;
    response.writeHead(body === undefined ? 404 : 200, { "content-type": "application/json" });
    response.end(JSON.stringify(body ?? { detail: "not found" }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}

const itemPath = (name: string) => `/stores/held/docs/held/host-c/holder/2026/11/09/${name}.md`;

async function heldFiles(dir: string, repo: string, task: string) {
  await mkdir(join(dir, "bodies"), { recursive: true });
  const item = (name: string, title: string) => ({
    path: itemPath(name),
    relpath: `docs/held/host-c/holder/2026/11/09/${name}.md`,
    store: repo,
    kind: "decision",
    status: "open",
    selection: "current",
    session: "holder@host-c",
    machine: "host-c",
    task,
    title,
    ask: `Answer ${title}`,
    created_at: "2026-11-09T10:00:00Z",
  });
  await writeFile(
    join(dir, "review.json"),
    JSON.stringify({
      schema: 1,
      fingerprint: "f1",
      host: "host-c",
      pair: ["host-c"],
      scope: "group",
      read_at: "2026-11-09T12:00:00Z",
      stores: { [repo]: { path: "/stores/held/docs/held", status: "ok", error: null } },
      items: [item("record", "How an answer is recorded")],
    }),
  );
  await writeFile(
    join(dir, "options.json"),
    JSON.stringify({
      version: 1,
      items: [
        {
          item: itemPath("record"),
          kind: "decision",
          error: null,
          decisions: [
            {
              id: "D-3",
              title: "How an answer is recorded",
              options: [
                { key: "a", label: "Name the option and say a control chose it" },
                { key: "b", label: "Fill the composer and require Send" },
              ],
              recommended: "a",
              anchor: "decision-d-3",
            },
          ],
        },
      ],
    }),
  );
  await writeFile(
    join(dir, "bodies", "record.md"),
    "# How an answer is recorded\n\nThe options follow.\n",
  );
}

async function openOthers(page: Page) {
  await page.getByText(/^Other documents and tasks/).click();
}

const reviewTest = test.extend<{ review: ReviewApp }>({
  review: async ({ configHome, page }, use) => {
    const { store, ids, queue, served, held } = await unbudgeted(async () => {
      const store = await createStore("e2e");
      const ids = {
        blocked: await store.create("Blocked on the space", { status: "blocked", priority: 1 }),
        running: await store.create("Running work", { status: "in_progress", priority: 2 }),
      };
      await store.bd("update", ids.blocked, "--assignee", "worker");
      await store.bd(
        "comments",
        "add",
        ids.blocked,
        "[blocked 2026-11-09T10:00:00Z] from: in_progress\nwhy: Waiting on owner\nwaits on: party:owner",
      );
      await store.bd("update", ids.running, "--assignee", "worker", "--type", "bug");
      const repo = basename(store.dir);
      const held = join(configHome, "held");
      await heldFiles(held, repo, ids.running);
      await writeFile(join(held, "answer.json"), JSON.stringify({ workflow_id: "answer/test" }));
      const queue = await startQueue();
      const served = await serve(store.dir, configHome, {
        auth: { signing_key: "state:dispatch-signing-key" },
        extra: [
          `[hosts.host-b]\nallow_repos = ["${repo}"]`,
          `[hosts.host-c]\nallow_repos = ["${repo}"]`,
          `[review]\ncommand = ${JSON.stringify([process.execPath, FAKE_HELD, held])}`,
          `[queue]\nurl = "${queue.url}"`,
          `[dispatch]\nhost = "host-b"\nrecord = "local"`,
          `[decision_answer]\ncommand = ${JSON.stringify([process.execPath, FAKE_HELD, held])}\ncwd = ${JSON.stringify(held)}\nanswered_by = "Reviewer"`,
        ].join("\n\n"),
      });
      return { store, ids, queue, served, held };
    });
    try {
      const read = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/review",
      );
      await page.goto(new URL("review", served.url).href);
      const failures = ((await (await read).json()) as { failures: unknown[] }).failures;
      expect(failures, "the Review view's read of the store").toEqual([]);
      await use({ page, store: unbudgetedStore(store), ids, held });
    } finally {
      await served.stop();
      await new Promise((resolve) => queue.server.close(resolve));
      await store.remove();
    }
  },
});

async function answerValue(held: string): Promise<string | undefined> {
  const call = (await readFile(join(held, "calls.jsonl"), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as string[])
    .find(([verb]) => verb === "answer");
  return call?.[call.indexOf("--value") + 1];
}

reviewTest.describe("the Review view", () => {
  reviewTest(
    "should show the recommended option in the queue and send option feedback",
    async ({ review: { page, held } }) => {
      const back = page.getByRole("button", { name: /Back to the list/ });
      if (await back.isVisible()) await back.click();
      const row = page.getByRole("region", { name: "Answer", exact: true }).getByRole("listitem");
      await expect(row.getByText(/Recommended: .*Name the option/)).toBeVisible({
        timeout: budget(4_000),
      });
      await row
        .getByRole("button", { name: /How an answer is recorded/ })
        .first()
        .click();
      await page.getByRole("radio", { name: /Fill the composer/ }).click();
      const feedback = page.getByLabel("Feedback for D-3 (optional)");
      await page.keyboard.press("Tab");
      await expect(feedback).toBeFocused();
      await page.keyboard.type("Keep a visible record of the original option.");
      const sent = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/api/dispatch/answer",
      );
      await page.getByRole("button", { name: "Send choices" }).click();
      const response = await sent;
      expect(response.status()).toBe(202);
      const answer = await answerValue(held);
      expect(answer).toContain("D-3: (b) Fill the composer and require Send");
      expect(answer).toContain("Keep a visible record of the original option.");
    },
  );

  reviewTest(
    "should send a written answer when none of the options fit",
    async ({ review: { page, held } }) => {
      await page.getByRole("button", { name: "Write an answer" }).click({ timeout: budget(4_000) });
      await expect(page.getByLabel("Your answer")).toBeFocused();
      await page.keyboard.type("Please propose a staged rollout as a third option.");
      const sent = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/api/dispatch/answer",
      );
      await page.getByRole("button", { name: "Send answer" }).click();
      const response = await sent;
      expect(response.status()).toBe(202);
      expect(await answerValue(held)).toBe("Please propose a staged rollout as a third option.");
    },
  );

  reviewTest(
    "should answer a held decision with one key after the undo window",
    async ({ review }) => {
      const { page, held } = review;
      const card = page.getByRole("radiogroup", { name: "D-3: How an answer is recorded" });
      await expect(card).toBeFocused();
      await expect(card.getByRole("radio", { checked: true })).toContainText("(a)");
      await page.getByText("Full context", { exact: true }).click();
      await expect(page.getByTestId("held-body")).toContainText("The options follow.");
      await page.getByText("Full context", { exact: true }).click();
      await card.focus();
      const answered = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/api/dispatch/answer",
        { timeout: budget(20_000) },
      );
      await page.keyboard.press("Enter");
      await expect(page.getByText(/Answering D-3 \(a\)/)).toBeVisible();
      const reply = await answered;
      expect(reply.status()).toBe(202);
      expect(await reply.json()).toEqual({ workflowId: "answer/test", recipient: "worker@host-b" });
      expect(await answerValue(held)).toContain(
        "D-3: (a) Name the option and say a control chose it",
      );
      await expect(page.getByText("Answer workflow started")).toBeVisible();
      await writeFile(
        join(held, "status.json"),
        JSON.stringify({
          saved: true,
          sent_to_session: "worker@host-b",
          delivery: "confirmed",
          task_status: "ready",
          store_published: true,
        }),
      );
      await expect(page.getByText("Answer saved")).toBeVisible();
      await expect(page.getByText("Task status: ready")).toBeVisible();
    },
  );

  reviewTest("should cancel a one-key answer on Escape and write nothing", async ({ review }) => {
    const { page } = review;
    let wrote = false;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/dispatch/answer") wrote = true;
    });
    await expect(page.getByRole("radiogroup", { name: /D-3/ })).toBeFocused();
    await page.keyboard.press("2");
    await page.keyboard.press("Escape");
    await expect(page.getByText(/Answering/)).toHaveCount(0);
    await page.waitForTimeout(6_000);
    expect(wrote).toBe(false);
  });

  reviewTest(
    "should carry its filters in the URL and draw the same list when the URL is opened",
    async ({ review }) => {
      const { page, ids } = review;
      const openFiltersIfMobile = async () => {
        const toggle = page.locator("button.bu-review-filters-toggle");
        if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) !== "true") {
          await toggle.click();
        }
      };
      if ((page.viewportSize()?.width ?? 0) < 600) {
        await page.getByRole("button", { name: /Back to the list/ }).click();
      }
      await openOthers(page);
      await openFiltersIfMobile();
      await page.getByLabel("Type").selectOption("bug");
      await expect(page).toHaveURL(/[?&]type=bug/);
      await expect(page.locator(`[data-entry$=":${ids.running}"]`).first()).toBeVisible();
      await expect(page.locator(`button[data-entry$=":${ids.blocked}"]`)).toHaveCount(0);
      await page.reload();
      if ((page.viewportSize()?.width ?? 0) < 600) {
        const back = page.getByRole("button", { name: /Back to the list/ });
        if (await back.isVisible()) await back.click();
      }
      await openFiltersIfMobile();
      await expect(page.getByLabel("Type")).toHaveValue("bug");
      await expect(page.locator(`button[data-entry$=":${ids.blocked}"]`)).toHaveCount(0);
    },
  );

  reviewTest(
    "should send a prompt from the composer, keep its action on screen and show it queued",
    async ({ review }) => {
      const { page, ids } = review;
      if ((page.viewportSize()?.width ?? 0) < 600) {
        await page.getByRole("button", { name: /Back to the list/ }).click();
      }
      await openOthers(page);
      await page.locator(`button[data-entry$=":${ids.running}"]`).click();
      await page.getByRole("button", { name: "Write a prompt" }).click();
      const editor = page.getByLabel("Prompt text");
      await expect(editor).toBeFocused();
      await page.keyboard.type("Report where the run stands");
      await page.keyboard.press("Enter");
      await page.keyboard.type("then stop");
      const action = page.getByTestId("composer-submit");
      await expect(action).toBeInViewport();
      const sent = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/dispatch/prompt",
      );
      await action.click();
      expect((await sent).status()).toBe(201);
      await expect(page.locator("[data-indicator='delivery']")).toContainText("queued");
      await expect(page.locator("[data-indicator='liveness']")).toContainText("active");
      await expect(page.locator("[data-indicator='liveness']")).toContainText(
        "from the work queue's session registry",
      );
      const comments = JSON.parse(await review.store.bd("comments", ids.running, "--json")) as {
        text: string;
      }[];
      expect(comments.some((comment) => comment.text.includes("magist dispatch"))).toBe(true);
    },
  );

  reviewTest(
    "should give a phone 44 px targets, reach each option with Tab and not move while it loads",
    async ({ review }, info) => {
      const { page } = review;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.route("**/api/review", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue();
      });
      await page.addInitScript(() => {
        const moved: number[] = [];
        Object.assign(window, { moved });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            moved.push((entry as PerformanceEntry & { value: number }).value);
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.reload();
      const options = page.getByRole("radio");
      await expect(options.first()).toBeVisible();
      const moved = await page.evaluate(() => (window as unknown as { moved: number[] }).moved);
      expect(moved.reduce((sum, value) => sum + value, 0)).toBeLessThan(0.1);

      const small = await page
        .locator(".app-review :is(button, summary, select, label:has(input[type=checkbox]))")
        .evaluateAll((controls) =>
          controls
            .filter((control) => control.checkVisibility())
            .map((control) => ({
              name: control.textContent?.trim().slice(0, 40),
              height: control.getBoundingClientRect().height,
              width: control.getBoundingClientRect().width,
            }))
            .filter(({ height, width }) => height < 44 || width < 44),
        );
      expect(small).toEqual([]);

      await page.getByRole("radiogroup").first().focus();
      const marked = page.getByRole("radio", { checked: true });
      const before = await marked.getAttribute("data-option");
      for (const option of await options.all()) {
        await page.keyboard.press("Tab");
        await expect(option).toBeFocused();
      }
      await expect(marked).toHaveAttribute("data-option", before ?? "");
      await page.screenshot({ path: info.outputPath("phone-decision.png") });
    },
  );

  reviewTest(
    "should offer the skill catalog on / in the composer and complete the chosen skill",
    async ({ review }) => {
      const { page, ids } = review;
      if ((page.viewportSize()?.width ?? 0) < 600) {
        await page.getByRole("button", { name: /Back to the list/ }).click();
      }
      await openOthers(page);
      await page.locator(`button[data-entry$=":${ids.running}"]`).click();
      const catalog = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/dispatch/skills",
      );
      await page.getByRole("button", { name: "Write a prompt" }).click();
      expect((await catalog).status()).toBe(200);
      await expect(page.getByLabel("Prompt text")).toBeFocused();
      await page.keyboard.type("/imp");
      await expect(page.locator("[data-skill='imp']")).toHaveAttribute(
        "data-skill-verdict",
        "invalid",
      );
      await expect(page.getByTestId("skill-suggestion-beads-task")).toHaveCount(0);
      await page.keyboard.press("Enter");
      await expect(page.locator("[data-skill='implement']")).toHaveAttribute(
        "data-skill-verdict",
        "valid",
      );
      await page.keyboard.type(" and /nonsense");
      await expect(page.locator("[data-skill='nonsense']")).toHaveAttribute(
        "data-skill-verdict",
        "invalid",
      );
    },
  );

  reviewTest(
    "should refuse a prompt holding a secret and name the rule without the text",
    async ({ review }) => {
      const { page, ids } = review;
      if ((page.viewportSize()?.width ?? 0) < 600) {
        await page.getByRole("button", { name: /Back to the list/ }).click();
      }
      await openOthers(page);
      await page.locator(`button[data-entry$=":${ids.running}"]`).click();
      await page.getByRole("button", { name: "Write a prompt" }).click();
      await expect(page.getByLabel("Prompt text")).toBeFocused();
      const secret = ["AKIA", "IOSFODNN7", "EXAMPLE"].join("");
      await page.keyboard.type(`use ${secret} now`);
      let sent = false;
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/dispatch/prompt") sent = true;
      });
      await page.getByTestId("composer-submit").click();
      const alert = page.locator(".composer-refusal");
      await expect(alert).toContainText("AWS access key id");
      await expect(alert).not.toContainText(secret);
      expect(sent).toBe(false);
    },
  );

  reviewTest(
    "should unblock a task with a resolution and hold its next-step prompt until the unblock is acted on",
    async ({ review }) => {
      const { page, ids } = review;
      if ((page.viewportSize()?.width ?? 0) < 600) {
        await page.getByRole("button", { name: /Back to the list/ }).click();
      }
      await openOthers(page);
      await page.locator(`button[data-entry$=":${ids.blocked}"]`).click();
      await page.getByLabel("Resolution").fill("The space is approved.");
      await page.getByLabel(/Next-step prompt/).fill("Publish the drafts.");
      const sent = page.waitForResponse(
        (response) => new URL(response.url()).pathname === "/api/dispatch/unblock",
      );
      await page.getByRole("button", { name: "Unblock" }).click();
      expect((await sent).status()).toBe(201);
      await expect(page.getByText(/waits for the unblock to be acted on/)).toBeVisible();
    },
  );
});
