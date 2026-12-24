import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "./fixtures.ts";

test("a long queue is drawn a page at a time", async ({ unopened, page, isMobile }, info) => {
  const file = join(unopened.configHome, "queue.md");
  const issues = Array.from(
    { length: 130 },
    (_, index) => `## Queue item ${String(index + 1).padStart(3, "0")}\n`,
  );
  await writeFile(file, issues.join("\n"));
  await unopened.store.bd("create", "-f", file);

  await page.goto(`${unopened.url}queue`);
  const rows = page.locator(".bu-queue-row");
  await expect(rows).toHaveCount(100);
  await page.screenshot({ path: info.outputPath("queue-first-rows.png") });

  const more = page.getByRole("button", { name: "Show 30 more of 30" });
  await more.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("queue-show-more.png") });
  await (isMobile ? more.tap() : more.click());

  await expect(rows).toHaveCount(130);
  await expect(page.getByRole("button", { name: /^Show \d+ more/ })).toHaveCount(0);
  await rows.last().scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("queue-all-rows.png") });
});
