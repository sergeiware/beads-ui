import { join } from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { type RepoStore, repoStore, type StoreHost, storeHost } from "../test/host-stores.ts";
import { budget } from "./budget.ts";
import { expect, type Served, serve, test } from "./fixtures.ts";

const ALPHA = "alpha-service-with-a-deliberately-long-repository-name";
const BETA = "beta-service-with-another-long-repository-name";
const OWNER = "example-host/worker-session-with-a-long-name";
const WIDTHS = [
  { name: "390", width: 390, height: 844, touch: true },
  { name: "1280", width: 1280, height: 800, touch: false },
];
const LONG_REASON =
  "Waiting for the supplier to confirm the delivery window before the migration can start, " +
  "then the team has to rehearse the rollback on a copy of the data, agree a maintenance " +
  "window with the people who use the service and book somebody to watch it on the day. " +
  "After that the old copy is kept for a month, the reports are checked against it each week, " +
  "and only then is the old copy archived, with a note of who checked and what they found.";
const MACHINE_NOTES = {
  json: '```json\n{"event": "claim", "generation": 3}\n```',
  bare: '{\n  "event": "release",\n  "generation": 4\n}',
  released: "[owner-released example-one -> example-two gen=00000000-0000]",
  completed: "[pickup-block-complete] generation 5 recorded",
};

let host: StoreHost;
let served: Served;
const blocked: Record<string, string> = {};

async function blockedTask(store: RepoStore, title: string, comment: string): Promise<string> {
  const id = await store.create(title, { status: "blocked" });
  await store.bd("comments", "add", id, comment);
  return id;
}

test.beforeAll(async () => {
  test.setTimeout(budget(300_000));
  host = await storeHost();
  const [alpha, beta, hidden] = await Promise.all([
    repoStore(join(host.root, ALPHA), { prefix: "alp" }),
    repoStore(join(host.root, BETA), { prefix: "bet" }),
    repoStore(join(host.root, "hidden"), { prefix: "hid" }),
  ]);
  if (alpha === undefined || beta === undefined || hidden === undefined) throw new Error("stores");
  const assigned = await alpha.create(
    "Rework the import pipeline so that a long title still wraps inside its column",
    { id: "alp-rework-the-import-pipeline-with-a-long-id" },
  );
  await alpha.bd("update", assigned, "--assignee", OWNER);
  await beta.create("Second store task", { priority: 1 });
  for (const [kind, note] of Object.entries(MACHINE_NOTES)) {
    blocked[kind] = await blockedTask(alpha, `Blocked with a ${kind} record`, note);
  }
  blocked.long = await blockedTask(alpha, "Blocked with a long reason", LONG_REASON);
  blocked.mixed = await blockedTask(
    alpha,
    "Blocked with a reason and a record",
    `Waiting on the vendor\n${MACHINE_NOTES.released}`,
  );
  await host.inventory([
    { prefix: "bet", dir: beta.dir },
    { prefix: "hid", dir: hidden.dir },
  ]);
  served = await serve(alpha.dir, join(host.root, "config"), {
    allowRepos: [ALPHA, BETA],
    env: { HOME: host.home },
  });
});

test.afterAll(async () => {
  await served?.stop();
  await host?.remove();
});

async function open(browser: Browser, size: (typeof WIDTHS)[number]) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
  });
  return { context, page: await context.newPage() };
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (found === null) throw new Error(`${locator} is not laid out`);
  return found;
}

async function expectInside(locator: Locator, width: number, margin = 0) {
  await expect(locator).toBeVisible();
  const found = await box(locator);
  expect(found.x, `${locator} starts inside the page`).toBeGreaterThanOrEqual(margin);
  expect(found.x + found.width, `${locator} ends inside the page`).toBeLessThanOrEqual(
    width - margin,
  );
}

const sideways = (locator: Locator) =>
  locator.evaluate((element) => element.scrollWidth - element.clientWidth);

const main = (page: Page) => page.locator("main");

test.describe("the pages of the board", () => {
  test.skip(({ isMobile }) => isMobile, "each test sets its own device");

  for (const size of WIDTHS) {
    test(`should list the stores compactly, without bullets, with one notice at ${size.name}`, async ({
      browser,
    }) => {
      const { context, page } = await open(browser, size);
      try {
        await page.goto(`${served.url}projects`);
        const stores = main(page).getByRole("region", { name: /^(All stores|.*-name)$/ });
        await expect(stores).toHaveCount(3);
        expect(
          await main(page)
            .locator("li")
            .evaluateAll(
              (items) =>
                items.filter((item) => getComputedStyle(item).listStyleType !== "none").length,
            ),
          "list items that draw a marker",
        ).toBe(0);
        await expect(page.getByText("configuration notice")).toHaveCount(1);
        const boxes = await Promise.all((await stores.all()).map(box));
        if (size.width >= 1280) {
          expect(boxes[1]?.y, "stores sit side by side").toBe(boxes[0]?.y);
        }
        for (const entry of boxes) expect(entry.height, "a compact row").toBeLessThan(200);
        expect(await sideways(page.locator("html"))).toBeLessThanOrEqual(1);
      } finally {
        await context.close();
      }
    });

    test(`should show the whole Backlog row without sideways scrolling at ${size.name}`, async ({
      browser,
    }) => {
      const { context, page } = await open(browser, size);
      try {
        await page.goto(`${served.url}backlog`);
        const row = page.locator("tr[data-row-id]").filter({ hasText: "Rework the import" });
        await expect(row).toBeVisible();
        await expectInside(row.getByRole("link"), size.width);
        await expectInside(row.getByLabel(/^Status of/), size.width);
        await expectInside(row.getByLabel(/^Priority of/), size.width);
        await expectInside(row.getByRole("button", { name: /worker-session/ }), size.width);
        await expectInside(row.getByRole("button", { name: /down one place/ }), size.width);
        if (size.width < 640) {
          const owner = row.getByRole("button", { name: /worker-session/ });
          expect(await sideways(owner), "the assignee is not cut").toBeLessThanOrEqual(0);
        }
        const short = page.locator("tr[data-row-id]").filter({ hasText: "Second store task" });
        expect((await box(short.locator(".bu-id > *"))).height, "a short id").toBeLessThan(30);
        const lines = await short.locator(".bu-repo > *").evaluate((path) => {
          const range = document.createRange();
          range.selectNodeContents(path);
          return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
        });
        if (size.width < 640) expect(lines, "lines of a long repository path").toBeLessThan(4);
        expect(await sideways(page.locator(".bu-backlog")), "the Backlog fits").toBeLessThanOrEqual(
          0,
        );
      } finally {
        await context.close();
      }
    });

    test(`should keep the Queue filters and text inside the page at ${size.name}`, async ({
      browser,
    }) => {
      const { context, page } = await open(browser, size);
      try {
        await page.goto(`${served.url}queue`);
        await expect(page.locator(".bu-queue-row").first()).toBeVisible();
        for (const select of await page.locator(".bu-queue select").all()) {
          await expectInside(select, size.width);
        }
        await expectInside(page.locator(".bu-queue-order"), size.width, 8);
        await expectInside(page.locator(".bu-queue-row").first(), size.width, 8);
      } finally {
        await context.close();
      }
    });

    test(`should show readable block reasons and keep each full record at ${size.name}`, async ({
      browser,
    }) => {
      const { context, page } = await open(browser, size);
      try {
        await page.goto(`${served.url}queue?blocked=1`);
        const row = (kind: string) =>
          page.locator(".bu-queue-row").filter({ hasText: blocked[kind] ?? kind });
        for (const [kind, note] of Object.entries(MACHINE_NOTES)) {
          const reason = row(kind).locator(".bu-blocker");
          await expect(reason).toHaveText("Blocked, no reason given");
          const record = row(kind).locator(".bu-block-record");
          await expect(record.locator("pre")).toBeHidden();
          await record.locator("summary").click();
          await expect(record.locator("pre")).toBeVisible();
          expect(await record.locator("pre").textContent()).toBe(note);
          await expectInside(record.locator("pre"), size.width);
        }

        await expect(row("mixed").locator(".bu-blocker")).toHaveText(
          "Blocked by Waiting on the vendor",
        );
        await row("mixed").locator(".bu-block-record summary").click();
        await expect(row("mixed").locator(".bu-block-record pre")).toContainText("owner-released");

        const long = row("long").locator(".bu-blocker");
        await expect(long).toContainText("book somebody to watch it");
        const lines = () =>
          long.evaluate(
            (element) =>
              element.getBoundingClientRect().height /
              Number.parseFloat(getComputedStyle(element).lineHeight),
          );
        expect(await lines(), "clamped").toBeLessThanOrEqual(2.1);
        await row("long").getByRole("button", { name: "Show full reason" }).click();
        expect(await lines(), "opened").toBeGreaterThan(2.1);
        await row("long").getByRole("button", { name: "Show less" }).click();
        expect(await lines(), "closed again").toBeLessThanOrEqual(2.1);
        await expect(row("mixed").getByRole("button", { name: "Show full reason" })).toHaveCount(0);
      } finally {
        await context.close();
      }
    });

    for (const view of ["roadmap", "analytics", "sessions"]) {
      test(`should ask for a store calmly on ${view} and open it from the page at ${size.name}`, async ({
        browser,
      }) => {
        const { context, page } = await open(browser, size);
        try {
          await page.goto(`${served.url}${view}`);
          const picker = main(page).getByRole("combobox", { name: "Store to show" });
          await expect(picker).toBeVisible();
          await expectInside(picker, size.width, 8);
          await expectInside(main(page).getByText("This view reads one store"), size.width, 8);
          if (view === "sessions") {
            const hosted = main(page).getByRole("heading", { name: "Hosted sessions" });
            await expectInside(hosted, size.width, 8);
          }
          await expect(main(page).getByRole("alert")).toHaveCount(0);
          await picker.selectOption({ label: BETA });
          await expect(page).toHaveURL(new RegExp(`/${view}\\?store=${BETA}`));
          await expect(picker).toHaveCount(0);
          await expect(main(page).locator(`.bu-${view}`)).toBeVisible();
          await expectInside(main(page).locator(`.bu-${view} h2`).first(), size.width, 8);
          await expect(main(page).getByRole("alert")).toHaveCount(0);
        } finally {
          await context.close();
        }
      });
    }

    test(`should still show a real server failure as a failure at ${size.name}`, async ({
      browser,
    }) => {
      const { context, page } = await open(browser, size);
      try {
        await page.route("**/api/roadmap*", (route) =>
          route.fulfill({
            status: 502,
            json: { error: { kind: "bd", source: "bd list", message: "the store is broken" } },
          }),
        );
        await page.goto(`${served.url}roadmap?store=${BETA}`);
        await expect(main(page).getByRole("alert")).toContainText("the store is broken");
        await expectInside(main(page).getByRole("alert"), size.width, 8);
      } finally {
        await context.close();
      }
    });
  }

  test("should give the phone header a 44 px Search button with its icon centred", async ({
    browser,
  }) => {
    for (const touch of [true, false]) {
      const { context, page } = await open(browser, {
        name: "390",
        width: 390,
        height: 844,
        touch,
      });
      try {
        await page.goto(`${served.url}projects`);
        const search = page.getByRole("banner").getByRole("button", { name: /^Search/ });
        const button = await box(search);
        expect(button.width).toBeGreaterThanOrEqual(44);
        expect(button.height).toBeGreaterThanOrEqual(44);
        const icon = await box(search.locator("svg"));
        expect(Math.abs(icon.x + icon.width / 2 - (button.x + button.width / 2))).toBeLessThan(1);
        expect(Math.abs(icon.y + icon.height / 2 - (button.y + button.height / 2))).toBeLessThan(1);
      } finally {
        await context.close();
      }
    }
  });
});
