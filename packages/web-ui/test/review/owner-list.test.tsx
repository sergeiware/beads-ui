import { heldEntry, type ReviewItem } from "@beads-ui/core";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installClipboardStubs } from "../composer/harness.ts";
import { heldOf, issue, item, loaded, renderReview, taskOf } from "./fixtures.tsx";

const titles = (name: string) =>
  within(screen.getByRole("region", { name }))
    .queryAllByRole("listitem")
    .map((row) => row.querySelector(".bu-review-title")?.textContent);

const decision = (name: string, overrides: Partial<ReviewItem> = {}) =>
  heldOf(item(name, overrides));

const others = () => screen.getByText(/^Other documents and tasks/).closest("details");

beforeEach(() => installClipboardStubs());
afterEach(cleanup);

describe("the Review view's main list", () => {
  it("should hold only the decision when a decision, a progress review and tasks are open", () => {
    renderReview({
      state: loaded([
        heldOf(item("progress", { kind: "progress-review" })),
        decision("choose"),
        heldOf(item("stuck", { kind: "blocker" })),
        taskOf(issue("w-1", { status: "blocked", priority: 0 })),
        taskOf(issue("w-2", { priority: 0 })),
      ]),
    });
    expect(titles("Answer")).toEqual(["Decide choose"]);
    expect(titles("Documents")).toEqual(["Decide progress", "Decide stuck"]);
    expect(others()?.open).toBe(false);
    expect(others()?.contains(screen.getByRole("region", { name: "Unblock" }))).toBe(true);
    expect(others()?.contains(screen.getByRole("region", { name: "Answer" }))).toBe(false);
  });

  it("should order by cost of delay, then age, with untriaged decisions last", () => {
    renderReview({
      state: loaded([
        decision("untriaged", { createdAt: "2026-11-01T10:00:00Z" }),
        decision("low", { costOfDelay: "low", createdAt: "2026-11-01T10:00:00Z" }),
        decision("high-new", { costOfDelay: "high", createdAt: "2026-11-05T10:00:00Z" }),
        decision("medium", { costOfDelay: "medium" }),
        decision("high-old", { costOfDelay: "high", createdAt: "2026-11-03T10:00:00Z" }),
      ]),
    });
    expect(titles("Answer")).toEqual([
      "Decide high-old",
      "Decide high-new",
      "Decide medium",
      "Decide low",
      "Decide untriaged",
    ]);
  });

  it("should show triage and order by delay, then shortest answer, then age", () => {
    renderReview({
      state: loaded([
        decision("long", { costOfDelay: "high", answerEffort: "read" }),
        decision("medium", { costOfDelay: "medium", answerEffort: "one-word" }),
        decision("quick", { costOfDelay: "high", answerEffort: "one-word" }),
        decision("minutes", { costOfDelay: "high", answerEffort: "minutes" }),
        decision("quick-old", {
          costOfDelay: "high",
          answerEffort: "one-word",
          createdAt: "2026-11-01T10:00:00Z",
        }),
      ]),
    });
    expect(titles("Answer")).toEqual([
      "Decide quick-old",
      "Decide quick",
      "Decide minutes",
      "Decide long",
      "Decide medium",
    ]);
    expect(screen.getAllByText("Delay: high")).toHaveLength(4);
    expect(screen.getAllByText("Effort: one-word")).toHaveLength(3);
    expect(screen.getByText("Effort: minutes")).toBeTruthy();
    expect(screen.getByText("Effort: read")).toBeTruthy();
  });

  it.each([
    [0, "high"],
    [1, "high"],
    [2, "medium"],
    [3, "low"],
    [4, "low"],
  ] as const)(
    "should show derived delay for a held item linked to a P%s task",
    (priority, delay) => {
      const joined = { issue: issue("linked", { priority }), repo: "work-repo" };
      renderReview({
        state: loaded([
          decision("unlinked"),
          heldEntry(item("linked"), joined),
          heldEntry(item("stated", { costOfDelay: "low" }), joined),
        ]),
      });
      expect(titles("Answer")).toContain("Decide linked");
      expect(titles("Answer").at(-1)).toBe("Decide unlinked");
      expect(screen.getByText(`Delay: ${delay} (derived from P${priority})`)).toBeTruthy();
      expect(screen.getByText("Delay: low", { exact: true })).toBeTruthy();
    },
  );

  it("should say nothing waits and offer the other documents when no decision is open", () => {
    renderReview({ state: loaded([heldOf(item("progress", { kind: "progress-review" }))]) });
    expect(screen.getByText("Nothing waits on you.")).toBeTruthy();
    expect(titles("Documents")).toEqual(["Decide progress"]);
    expect(document.querySelector(".bu-review")?.getAttribute("data-showing")).toBe("list");
    expect(document.querySelector<HTMLElement>(".bu-review-detail")?.hidden).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Decide progress/ }));
    expect(document.querySelector(".bu-review")?.getAttribute("data-showing")).toBe("detail");
    expect(others()?.open).toBe(true);
    expect(document.querySelector<HTMLElement>(".bu-review-detail")?.hidden).toBe(false);
  });

  it("should name the failed read and never say nothing waits when a read failed", () => {
    renderReview({
      state: loaded(
        [heldOf(item("progress", { kind: "progress-review" }))],
        [{ source: "held review", exitCode: 3 }],
      ),
    });
    expect(screen.getByRole("alert").textContent).toContain("held review could not be read");
    expect(screen.queryByText(/nothing waits/i)).toBeNull();
  });

  it("should open the other work and show its item when an outcome filter is chosen", () => {
    renderReview({
      state: {
        ...loaded([taskOf(issue("w-1", { labels: ["outcome:wake"] }))]),
        filters: { outcome: ["wake"] },
      },
    });
    expect(others()?.open).toBe(true);
    expect(document.querySelector<HTMLElement>(".bu-review-detail")?.hidden).toBe(false);
  });
});
