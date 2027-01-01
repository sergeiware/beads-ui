import { utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { hostConfig, hostEnv } from "../test/auth-env.ts";
import { serve } from "./fixtures.ts";
import { navLink, showViews } from "./harness/journeys.ts";

const sample = `<!doctype html>
<html lang="en">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sample</title>
  <style>
    body { margin: 0 auto; max-width: 50rem; padding: 1rem; font: 1rem/1.5 system-ui;
      background: #fff; color: #161616; }
    section { min-height: 110vh; }
    @media (prefers-color-scheme: dark) {
      body { background: #141414; color: #f7f7f7; }
      a { color: #9ecbff; }
    }
  </style>
</head>
<body data-note="a > b">
  <h1>Sample document</h1>
  <a href="#rows">Jump to rows</a>
  <p>Styled by (prefers-color-scheme: dark)</p>
  <a href="../projects" target="_self">Open Projects</a>
  <section id="rows" aria-label="Sample rows">
    <table><thead><tr><th>Column</th></tr></thead><tbody><tr><td>Sample row</td></tr></tbody></table>
  </section>
  <p>End of sample</p>
  <script>document.title = "Script ran";</script>
</body>
</html>`;

async function useTheme(page: Page, theme: "light" | "dark", isMobile: boolean) {
  const name = `${theme === "dark" ? "Dark" : "Light"} theme`;
  if (!isMobile) {
    const button = page.getByRole("button", { name: `Switch to ${theme} theme` });
    if (await button.isVisible()) await button.click();
    return;
  }
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByRole("menu", { name: "Account" })).toBeVisible();
  const item = page.getByRole("menuitem", { name });
  if (await item.isVisible()) await item.click();
  else await page.keyboard.press("Escape");
}

test("should read the Digest in both themes, scroll by keyboard and open links in a new tab", async ({
  page,
  isMobile,
}, info) => {
  const width = isMobile ? 390 : 1200;
  const host = await hostEnv();
  const path = join(host.configHome, "latest.html");
  const gatewayKey = join(host.configHome, "gateway-key");
  const web = '[web]\nbase_path = "/beads/"';
  const configure = (htmlPath: string) =>
    host.write(
      hostConfig({
        allowRepos: [],
        extra: `${web}\n[digest]\nhtml_path = ${JSON.stringify(htmlPath)}`,
      }),
    );
  let app: Awaited<ReturnType<typeof serve>> | undefined;
  try {
    await writeFile(gatewayKey, "fixture");
    app = await serve(
      host.configHome,
      host.configHome,
      { allowRepos: [], extra: web, env: { AIH_GATEWAY_KEY_FILE: gatewayKey } },
      false,
    );
    const entry = new URL("beads/", app.url);
    await page.setViewportSize({ width, height: 850 });
    await page.context().setExtraHTTPHeaders({ "x-aih-gateway": "fixture" });
    await page.goto(entry.href);
    await showViews(page);
    await navLink("Digest")(page).click();
    await expect(page).toHaveURL(new URL("digest", entry).href);
    const heading = page.getByRole("heading", { name: "Digest", exact: true });
    const frame = page.frameLocator('iframe[title="Morning digest"]');
    const capture = (state: string) =>
      page.screenshot({
        path: info.outputPath(`digest-${width}-${state}.png`),
        animations: "disabled",
      });
    await expect(frame.getByText("Digest file path is not configured.")).toBeVisible();
    await capture("unconfigured");

    await configure(path);
    await page.reload();
    await expect(frame.getByText("Digest file is missing.")).toBeVisible();
    await capture("missing");

    await configure(host.configHome);
    await page.reload();
    await expect(frame.getByText("Digest file could not be read.")).toBeVisible();
    await capture("unreadable");

    await writeFile(path, sample);
    await configure(path);
    await page.reload();
    await expect(frame.getByRole("heading", { name: "Sample document" })).toBeVisible();
    const body = frame.locator("body");
    await useTheme(page, "light", isMobile);
    await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
    expect(await body.evaluate(() => document.title)).toBe("Sample");
    expect(await body.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      850,
    );
    await capture("light");

    await useTheme(page, "dark", isMobile);
    await expect(body).toHaveCSS("background-color", "rgb(20, 20, 20)");
    await capture("dark");
    await useTheme(page, "light", isMobile);
    await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");

    await expect(frame.getByText("Styled by (prefers-color-scheme: dark)")).toBeVisible();
    await expect(frame.getByRole("link", { name: "Jump to rows" })).not.toHaveAttribute("target");
    const link = frame.getByRole("link", { name: "Open Projects" });
    await expect(link).toHaveAttribute("target", "_blank");
    await heading.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("PageDown");
    await expect.poll(() => body.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await capture("scrolled");

    const opened = page.waitForEvent("popup");
    await link.click();
    const projects = await opened;
    try {
      await expect(projects).toHaveURL(new URL("projects", entry).href);
    } finally {
      await projects.close();
    }
    await expect(page).toHaveURL(new URL("digest", entry).href);

    const old = new Date("2026-01-01T00:00:00Z");
    await utimes(path, old, old);
    await page.reload();
    await expect(frame.getByRole("note")).toContainText("Stale digest");
    await expect(frame.getByRole("heading", { name: "Sample document" })).toBeVisible();
    await capture("stale");

    await page.context().setExtraHTTPHeaders({});
    expect((await page.reload())?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Refused" })).toBeVisible();
    await capture("refused");
  } finally {
    await app?.stop();
    await host.remove();
  }
});
