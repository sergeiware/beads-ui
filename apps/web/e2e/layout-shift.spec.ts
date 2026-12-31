import type { Page, TestInfo } from "@playwright/test";
import { type App, expect, test } from "./fixtures.ts";

const LATE_MS = 1_200;
const NOTICE = "1 row from a repository not on this host's allowlist is hidden";

const reading = (at: string) => ({
  at,
  value: "Offline wake test: pass",
  met: null,
  config_verified: true,
  slot_verified: true,
  current: true,
});

/** One time for the whole answer: a reading dated after its check counts as another slot's. */
const outcomesAnswer = (at = new Date().toISOString()) => ({
  state: "ready",
  source_host: "host-a",
  config_fingerprint: "a".repeat(64),
  checked_at: at,
  signals: { state: "ready", reports: [] },
  outcomes: [1, 2, 3, 4, 5].map((rank) => ({
    id: `outcome-${rank}`,
    rank,
    title: `Outcome ${rank}`,
    owner: "worker",
    due_date: "2027-01-15",
    measure_command: "wake",
    last_reading: "Offline wake test: pass",
    latest_reading: reading(at),
    history: [reading(at)],
  })),
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The stream sends one event and ends, as the page check's stream does. */
async function endStreamAfterOneEvent(page: Page) {
  const data = JSON.stringify({ stores: [], asOf: new Date().toISOString() });
  let gone = false;
  await page.route("**/api/events", (route) =>
    gone
      ? route.abort()
      : route.fulfill({
          contentType: "text/event-stream",
          body: `retry: 500\nevent: change\ndata: ${data}\n\n`,
        }),
  );
  return () => {
    gone = true;
  };
}

async function recordShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: string[] = [];
    let total = 0;
    Object.assign(globalThis, { readShifts: () => ({ total, shifts }) });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
        sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[];
      }[]) {
        if (entry.hadRecentInput) continue;
        total += entry.value;
        const moved = entry.sources.map(({ node, previousRect, currentRect }) => {
          const name = node instanceof Element ? `${node.tagName}.${node.className}` : "text";
          return `${name} y ${Math.round(previousRect.y)} > ${Math.round(currentRect.y)}`;
        });
        shifts.push(`${entry.value.toFixed(3)}: ${moved.join("; ")}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

async function expectNoShift(page: Page) {
  await page.waitForTimeout(500);
  const { total, shifts } = await page.evaluate(() =>
    (globalThis as unknown as { readShifts(): { total: number; shifts: string[] } }).readShifts(),
  );
  test.info().annotations.push({ type: "layout-shift", description: total.toFixed(4) });
  expect(total, shifts.join("\n")).toBeLessThan(0.02);
}

async function loadsStill(
  late: "outcomes" | "board",
  { unopened, page }: { unopened: App; page: Page },
  info: TestInfo,
) {
  await unopened.store.create("A card on the board", { status: "in_progress" });
  await recordShifts(page);
  const loseStream = await endStreamAfterOneEvent(page);
  let notice = false;
  let streamGone = false;
  await page.route("**/api/outcomes", async (route) => {
    await pause(late === "outcomes" ? LATE_MS : 0);
    await route.fulfill({ json: outcomesAnswer() });
  });
  await page.route(/\/api\/board(\?|$)/, async (route) => {
    await pause(late === "board" ? LATE_MS : 0);
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, health: notice ? [NOTICE] : [] } });
  });
  await page.route("**/api/state", async (route) => {
    if (streamGone) await route.abort();
    else await route.continue();
  });

  await page.goto(unopened.url);
  const outcomes = page.getByRole("region", { name: "Fleet outcomes" });
  await expect(outcomes.getByRole("heading", { name: "Outcome 5" })).toBeVisible();
  await expect(page.locator("li.bu-card")).toHaveCount(1);
  await expectNoShift(page);
  await page.screenshot({ path: info.outputPath(`${late}-late.png`) });

  notice = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const summary = page.locator("details.app-notices summary");
  await expect(summary).toBeVisible();
  await expectNoShift(page);
  await summary.click();
  await expect(page.getByText(NOTICE)).toBeInViewport();
  await expectNoShift(page);
  await page.screenshot({ path: info.outputPath("notice-open.png") });
  await summary.click();

  streamGone = true;
  loseStream();
  const stale = page.locator(".app-stale");
  await expect(stale).toBeVisible();
  await expect(stale).toHaveAttribute("title", /^Live updates stale since .*; retrying$/);
  await expectNoShift(page);
  await page.screenshot({ path: info.outputPath("stream-ended.png") });
}

test("should keep the page still when the outcomes answer is the late one", async ({
  unopened,
  page,
}, info) => {
  await loadsStill("outcomes", { unopened, page }, info);
});

test("should keep the page still when the board answer is the late one", async ({
  unopened,
  page,
}, info) => {
  await loadsStill("board", { unopened, page }, info);
});

test("should draw the board when the outcomes never answer", async ({ unopened, page }) => {
  await unopened.store.create("A card on the board", { status: "in_progress" });
  await page.route("**/api/outcomes", () => undefined);
  await page.goto(unopened.url);
  await expect(page.locator("li.bu-card")).toHaveCount(1);
  await expect(page.getByText("Reading outcomes…")).toBeVisible();
});
