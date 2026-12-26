import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import type { TestStore } from "../test/store.ts";
import { type App, expect, test, unbudgeted } from "./fixtures.ts";

const finding = (kind: string, key: string, score: number, detail: string) => ({
  kind,
  target: { store: "garden", key },
  score,
  detail,
});

async function flag(store: TestStore, id: string, block: object) {
  const curation = {
    schema: "curation/1",
    findings: [],
    proposals: [],
    history: [],
    dismissed: [],
    ...block,
  };
  await store.bd(
    "update",
    id,
    `--metadata=${JSON.stringify({ curation })}`,
    "--add-label=curation:review",
  );
}

/** One epic, one twin and two flagged tasks of an invented garden. */
async function garden(store: TestStore) {
  return unbudgeted(async () => {
    const beds = await store.create("Look after the beds");
    await store.bd("update", beds, "--type", "epic");
    const twin = await store.create("Water the ferns every morning");
    const ferns = await store.create("Water the ferns", { priority: 1 });
    const moss = await store.create("Trim the moss");
    await flag(store, ferns, {
      findings: [
        finding("near_duplicate", twin, 0.81, "similarity"),
        finding("suggested_parent", beds, 5, "anchor terms"),
      ],
    });
    await flag(store, moss, {
      findings: [finding("suggested_relates_to", twin, 0.44, "similarity")],
    });
    return { beds, twin, ferns, moss };
  });
}

async function open(page: Page, app: App) {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(new URL("review", app.url).href);
  const section = page.getByRole("region", { name: /^Curation suggestions/ });
  await expect(section.getByText("Reading the suggestions…")).toHaveCount(0);
  return section;
}

async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath(`curation-${name}.png`), fullPage: true });
}

interface Stored {
  parent?: string;
  labels?: string[];
  dependencies?: { id: string; dependency_type: string }[];
}

const stored = async (store: TestStore, id: string) => (await store.show(id)) as Stored;

const linksOf = async (store: TestStore, id: string) =>
  ((await stored(store, id)).dependencies ?? []).map((one) => `${one.dependency_type} ${one.id}`);

const decided = (page: Page, id: string) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === `/api/issues/${id}/curation`,
  );

test("should show the suggestions of a task and link a duplicate", async ({
  unopened,
  page,
}, info) => {
  const { twin, ferns } = await garden(unopened.store);
  const section = await open(page, unopened);
  await expect(section.getByRole("heading", { name: "Curation suggestions (2)" })).toBeVisible();
  await expect(section.getByRole("button", { name: /Water the ferns/ })).toContainText(
    "Possible duplicate, Another parent",
  );
  const queue = await page.locator(".bu-review").boundingBox();
  const list = await page.locator(".bu-review-list").boundingBox();
  expect(list?.width).toBe(queue?.width);
  await shot(page, info, "list");

  await section.getByRole("button", { name: /Water the ferns/ }).click();
  const duplicate = section.getByRole("region", { name: `Possible duplicate of ${twin}` });
  await expect(duplicate).toContainText("Water the ferns every morning");
  await expect(
    duplicate.getByRole("link", { name: "Water the ferns every morning" }),
  ).toHaveAttribute("href", new RegExp(`issues/${twin}`));
  await expect(duplicate).toContainText("81% alike");
  await expect(section.getByRole("region", { name: /Could belong under/ })).toContainText(
    "Look after the beds",
  );
  await expect(section.getByRole("link", { name: "Open the task" })).toHaveAttribute(
    "href",
    new RegExp(`issues/${ferns}`),
  );
  await shot(page, info, "card");
  if ((page.viewportSize()?.width ?? 0) <= 760) {
    for (const button of await section.getByRole("button").all()) {
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    const link = section.getByRole("link", { name: "Open the task" });
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  const reply = decided(page, ferns);
  await duplicate.getByRole("button", { name: "Link them" }).click();
  expect((await reply).status()).toBe(200);
  await expect(duplicate).toHaveCount(0);
  const saved = section.getByText(/Approved: possible duplicate of/);
  await expect(saved).toContainText(twin);
  await expect(saved).toContainText("Water the ferns every morning");
  await expect(section.getByText("Saved. Approved.")).toBeVisible();
  await shot(page, info, "history");
  await expect(section.getByRole("heading", { name: "Water the ferns" })).toBeFocused();
  expect(await linksOf(unopened.store, ferns)).toContain(`relates-to ${twin}`);
});

test("should keep the page off the window's edge and show its time as a clock", async ({
  unopened,
  page,
}) => {
  await garden(unopened.store);
  await open(page, unopened);
  const bar = page.locator(".app-review-bar");
  await expect(bar.getByText(/^read at \d{2}:\d{2}:\d{2}$/)).toBeVisible();
  const main = (await page.locator(".app-review").boundingBox())?.x ?? 0;
  expect(((await bar.boundingBox())?.x ?? 0) - main).toBeGreaterThanOrEqual(12);
});

test("should list one kind of suggestion when that kind is chosen", async ({
  unopened,
  page,
}, info) => {
  await garden(unopened.store);
  const section = await open(page, unopened);
  const kinds = section.getByRole("combobox", { name: "Kind of suggestion" });
  await expect(kinds.getByRole("option")).toHaveText([
    "All kinds (2)",
    "Another parent (1)",
    "Possible duplicate (1)",
    "Related task (1)",
  ]);
  await kinds.selectOption({ label: "Related task (1)" });
  await expect(section.getByRole("button", { name: /Trim the moss/ })).toBeVisible();
  await expect(section.getByRole("button", { name: /Water the ferns/ })).toHaveCount(0);
  await expect(section.getByRole("heading", { name: "Curation suggestions (2)" })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) <= 760) {
    expect((await kinds.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await shot(page, info, "one-kind");
  await kinds.selectOption({ label: "All kinds (2)" });
  await expect(section.getByRole("button", { name: /Water the ferns/ })).toBeVisible();
});

test("should move a task to another parent only after the confirm", async ({
  unopened,
  page,
}, info) => {
  const { beds, ferns } = await garden(unopened.store);
  const section = await open(page, unopened);
  await section.getByRole("button", { name: /Water the ferns/ }).click();
  const parent = section.getByRole("region", { name: /Could belong under/ });
  await parent.getByRole("button", { name: "Change parent" }).click();
  await expect(parent.getByText("Parent now")).toBeVisible();
  await expect(parent.getByText("None", { exact: true })).toBeVisible();
  await expect(parent.locator("dd").last()).toContainText("Look after the beds");
  await expect(section.getByRole("region", { name: /Possible duplicate of/ })).toContainText(
    "Water the ferns every morning",
  );
  await shot(page, info, "parent-confirm");
  expect((await stored(unopened.store, ferns)).parent ?? "").toBe("");

  await parent.getByLabel("Why (optional, kept in the history)").fill("Same bed");
  const reply = decided(page, ferns);
  await parent.getByRole("button", { name: `Move to ${beds}` }).click();
  expect((await reply).status()).toBe(200);
  await expect(section.getByText(/Changed the parent/)).toContainText("Same bed");
  expect((await stored(unopened.store, ferns)).parent).toBe(beds);
});

test("should lock the card when the task changed, until it is read again", async ({
  unopened,
  page,
}, info) => {
  const { ferns } = await garden(unopened.store);
  const section = await open(page, unopened);
  await section.getByRole("button", { name: /Water the ferns/ }).click();
  const link = section.getByRole("button", { name: "Link them" });
  await expect(link).toBeEnabled();
  await unopened.store.bd("update", ferns, "--title=Water the ferns at noon");

  await link.click();
  const refusal = section.getByRole("alert");
  await expect(refusal).toContainText("That did not go through.");
  await expect(section.getByRole("region", { name: /Could belong under/ })).toContainText(
    "Look after the beds",
  );
  for (const button of await section.locator(".bu-curation-suggestion button").all()) {
    await expect(button).toBeDisabled();
  }
  await shot(page, info, "changed-elsewhere");
  expect(await linksOf(unopened.store, ferns)).toEqual([]);

  await refusal.getByRole("button", { name: "Show it as it is now" }).click();
  await expect(section.getByRole("heading", { name: "Water the ferns at noon" })).toBeVisible();
  await expect(link).toBeEnabled();
});

test("should say when the read fails and when nothing is flagged", async ({
  unopened,
  page,
}, info) => {
  await page.route("**/api/curation", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { kind: "failed", message: "the store is busy" } }),
    }),
  );
  const section = await open(page, unopened);
  await expect(section.getByRole("alert")).toContainText("The suggestions could not be read");
  await shot(page, info, "read-failed");

  await page.unroute("**/api/curation");
  await section.getByRole("button", { name: "Try again" }).click();
  await expect(section.getByText("Nothing to tidy up.")).toBeVisible();
  await shot(page, info, "empty");
});

test("should decide a suggestion with the keyboard alone", async ({ unopened, page }) => {
  const { moss } = await garden(unopened.store);
  const section = await open(page, unopened);
  await section.getByRole("button", { name: /Trim the moss/ }).focus();
  await page.keyboard.press("Enter");
  await expect(section.getByRole("heading", { name: "Trim the moss" })).toBeFocused();
  const reject = section.getByRole("button", { name: "Not related" });
  for (let step = 0; step < 12; step += 1) {
    if (await reject.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(reject).toBeFocused();
  const reply = decided(page, moss);
  await page.keyboard.press("Enter");
  expect((await reply).status()).toBe(200);
  await expect(section.getByText(/Rejected: related to/)).toBeVisible();
  await expect(section.getByRole("heading", { name: "Trim the moss" })).toBeFocused();
  expect((await stored(unopened.store, moss)).labels ?? []).not.toContain("curation:review");
});

test("should close a task another tool suggested, with a reason", async ({
  unopened,
  page,
}, info) => {
  const { store, configHome } = unopened;
  const compost = await unbudgeted(() => store.create("Turn the compost"));
  const folder = join(configHome, "home", "suggestions");
  await mkdir(folder, { recursive: true });
  const suggestion = {
    schema: "curation-suggestion/1",
    id: "compost-1",
    store: "garden",
    task: compost,
    task_updated_at: "2020-01-01T00:00:00Z",
    kind: "close",
    target: null,
    payload: {},
    rationale: "The heap was turned last week.",
    proposed_by: "ai:garden-helper",
    proposed_at: "2020-01-02T00:00:00Z",
    assessment: { reasons: ["The garden diary says so."], sources: ["https://example.com/diary"] },
  };
  await writeFile(join(folder, `${basename(store.dir)}.jsonl`), `${JSON.stringify(suggestion)}\n`);
  await appendFile(
    join(configHome, "beads-ui", "beads-ui.toml"),
    `\n[curation]\nsuggestions = "~/suggestions"\n`,
  );

  const section = await open(page, unopened);
  await section.getByRole("button", { name: /Turn the compost/ }).click();
  const closing = section.getByRole("region", { name: "Could be closed" });
  await expect(closing).toContainText("The heap was turned last week.");
  await expect(closing).toContainText("This task changed after the suggestion was made.");
  await closing.getByText("Reasons and sources").click();
  await expect(closing.getByRole("link", { name: "https://example.com/diary" })).toBeVisible();
  await closing.getByRole("button", { name: "Close it" }).click();
  const submit = closing.getByRole("button", { name: "Close the task" });
  await expect(submit).toBeDisabled();
  await closing.getByLabel("Close as").selectOption("done");
  await closing.getByLabel("Reason to close it (kept in the history)").fill("Turned last week");
  await shot(page, info, "close");
  if ((page.viewportSize()?.width ?? 0) <= 760) {
    const why = section.getByText("Reasons and sources");
    expect((await why.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  expect((await store.show(compost)) as { status: string }).toMatchObject({ status: "open" });

  const reply = decided(page, compost);
  await submit.click();
  expect((await reply).status()).toBe(200);
  await expect
    .poll(async () => (await store.show(compost)) as object)
    .toMatchObject({
      status: "closed",
    });
});
