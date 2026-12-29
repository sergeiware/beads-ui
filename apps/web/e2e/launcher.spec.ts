import { join } from "node:path";
import { repoStore, type StoreHost, storeHost } from "../test/host-stores.ts";
import { budget } from "./budget.ts";
import { expect, type Served, serve, test } from "./fixtures.ts";

const APPS = [
  { id: "portal", title: "Home", path: "/", kind: "portal", health: "healthy" },
  { id: "tasks", title: "Tasks", path: "/beads/", kind: "app", health: "healthy" },
  { id: "jobs", title: "Jobs", path: "/jobs/", kind: "app", health: "healthy" },
];

let host: StoreHost;
let served: Served;

test.beforeAll(async () => {
  test.setTimeout(budget(180_000));
  host = await storeHost();
  const store = await repoStore(join(host.root, "launcher"), { prefix: "launch" });
  await store.create("A card on the board");
  served = await serve(store.dir, join(host.root, "config"), {
    allowRepos: ["launcher"],
    env: { HOME: host.home },
  });
});

test.afterAll(async () => {
  await served?.stop();
  await host?.remove();
});

test.describe("launcher and theme", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/apps", (route) => route.fulfill({ json: APPS }));
    await page.goto(served.url);
    await expect(page.locator(".app-main li.bu-card")).toHaveCount(1);
  });

  test("should list the apps from the portal with Home first", async ({ page }) => {
    await page.getByRole("button", { name: "Apps" }).click();
    const items = page.getByRole("menu", { name: "Apps" }).getByRole("menuitem");
    await expect(items).toHaveText(["Home", "Tasks", "Jobs"]);
    await expect(items.first()).toHaveAttribute("href", "/");
  });

  test("should open dark and remember a switch to light", async ({ page }) => {
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const inBar = page.getByRole("button", { name: "Switch to light theme" });
    if (await inBar.isVisible()) await inBar.click();
    else {
      await page.getByRole("button", { name: "Account" }).click();
      await page.getByRole("menuitem", { name: "Light theme" }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("should not follow the app list to another address", async ({ page }) => {
    const other = "https://front.example/api/apps";
    const requested: string[] = [];
    const errors: string[] = [];
    page.on("request", (request) => requested.push(request.url()));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.unroute("**/api/apps");
    let asked = 0;
    await page.route(new URL("/api/apps", served.url).href, (route) => {
      asked += 1;
      return route.fulfill({ status: 302, headers: { location: other } });
    });
    await page.reload();
    await expect.poll(() => asked).toBeGreaterThan(0);
    await expect(page.locator(".app-main li.bu-card")).toHaveCount(1);
    await page.getByRole("button", { name: "Apps" }).click();
    await expect(page.getByRole("menu", { name: "Apps" }).getByRole("menuitem")).toHaveCount(0);
    expect(requested).not.toContain(other);
    expect(errors).toEqual([]);
  });

  test("should offer no refresh button", async ({ page }) => {
    await expect(page.getByRole("button", { name: /refresh/i })).toHaveCount(0);
  });
});
