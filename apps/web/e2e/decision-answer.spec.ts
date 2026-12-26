import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { answerApp, answerAt, decisionPath } from "../test/fixtures/decision-answer.ts";

const client = fileURLToPath(new URL("../dist/client/", import.meta.url));
const evidence = fileURLToPath(new URL("../../../docs/designs/evidence/", import.meta.url));

test("should answer decisions and show workflow progress", async ({ page, isMobile }) => {
  const width = isMobile ? 393 : 1280;
  const app = await answerApp(client, [
    { path: decisionPath, title: "Choose a release window" },
    { path: "/held/sample/question.md", title: "Check release staffing" },
    { path: "/held/sample/text.md", title: "Explain the release plan" },
  ]);
  try {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date(answerAt));
    const capture = async (state: string) => {
      const path = `${evidence}decision-answer-${width}-${state}.png`;
      const before = await readFile(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return undefined;
      });
      if (before !== undefined && process.env.UPDATE_EVIDENCE === undefined) return;
      const next = await page.screenshot({ animations: "disabled", fullPage: true, scale: "css" });
      if (before?.equals(next)) return;
      await writeFile(`${path}.next`, next);
      await rename(`${path}.next`, path);
    };
    await app.configure(false);
    await page.goto(new URL("review", app.url).href);
    const open = async (title: string) => {
      const back = page.getByRole("button", { name: /Back to the list/ });
      const heading = page.getByRole("heading", { name: title, exact: true });
      const row = page.locator("button.bu-review-open").filter({ hasText: title });
      await expect(row).toBeAttached();
      if (await heading.isVisible()) return;
      if (await back.isVisible()) await back.click();
      await row.click();
      await expect(heading).toBeVisible();
    };

    await open("Choose a release window");
    await expect(page.getByText("Answering is not set up.")).toBeVisible();
    await capture("unconfigured");

    await app.configure();
    await page.reload();
    await open("Choose a release window");
    const card = page.getByRole("radiogroup", { name: /Release window/ });
    await expect(card).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await capture("options");
    await page.getByText("Full context", { exact: true }).click();
    await expect(page.getByTestId("held-body")).toContainText("The release team needs an answer");
    await expect(page.getByRole("region", { name: "Beads task context" })).toBeVisible();
    await capture("context");
    await page.getByText("Full context", { exact: true }).click();
    await card.press("Enter");
    await expect(page.getByRole("button", { name: /Undo/ })).toBeVisible();
    await capture("undo");
    await page.getByRole("button", { name: /Undo/ }).click();
    await card.getByRole("radio", { name: /Weekend/ }).click();
    await app.write("answer.exit", 1);
    await page.getByRole("button", { name: "Send choices" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "The answer could not be started" }),
    ).toBeVisible();
    await expect(page.getByText("Answer saved")).toHaveCount(0);
    await capture("failed");
    await app.write("answer.exit", 0);
    await page.getByRole("button", { name: "Retry answer" }).click();
    await expect(page.getByText("Recipient: release-owner@sample-host")).toBeVisible();
    await expect(page.getByText("Answer workflow started")).toBeVisible();
    await expect(page.getByText("Workflow status is unavailable. Checking again…")).toBeVisible();
    await capture("started");

    await app.write("status.json", {
      saved: true,
      sent_to_session: "",
      delivery: "retrying",
      task_status: "blocked",
      store_published: false,
    });
    await expect(page.getByText("Answer saved")).toBeVisible();
    await expect(page.getByText("Delivery: retrying")).toBeVisible();
    await capture("retrying");
    await app.write("status.json", {
      saved: true,
      sent_to_session: "release-owner@sample-host",
      delivery: "confirmed",
      task_status: "ready",
      store_published: true,
    });
    await expect(page.getByText("Task status: ready")).toBeVisible();
    await capture("ready");

    await app.write("status.json", null);
    await open("Check release staffing");
    await page.getByRole("button", { name: "Ask a question" }).click();
    await expect(page.getByRole("button", { name: "Send question" })).toBeDisabled();
    await page.getByRole("textbox", { name: "Your question" }).fill("Who can cover the release?");
    await capture("question");
    await page.getByRole("button", { name: "Send question" }).click();
    await expect(page.getByText("Recipient: release-owner@sample-host")).toBeVisible();

    await open("Explain the release plan");
    await page.getByRole("button", { name: "Write an answer" }).click();
    await page.getByRole("button", { name: "Back to options" }).click();
    await page.getByRole("button", { name: "Write an answer" }).click();
    await page
      .getByRole("textbox", { name: "Your answer" })
      .fill("Schedule after the daily checks.");
    await capture("text");
    await page.getByRole("button", { name: "Send answer" }).click();
    await expect(page.getByText("Recipient: release-owner@sample-host")).toBeVisible();
  } finally {
    await app.close();
  }
});
