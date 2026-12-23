import {
  boardView,
  INITIAL_BOARD_STATE,
  type Issue,
  RANK_KEY,
  reduceBoard,
  type Status,
} from "@beads-ui/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Board, type BoardProps, dropOutcome } from "../src/index.ts";

afterEach(cleanup);

const STATUSES: Status[] = [
  { name: "open", category: "active", builtin: true },
  { name: "in_progress", category: "wip", builtin: true },
  { name: "blocked", category: "wip", builtin: true },
  { name: "deferred", category: "frozen", builtin: true },
  { name: "closed", category: "done", builtin: true },
];

function issue(id: string, status: string, rank?: string): Issue {
  return {
    id,
    title: `Title of ${id}`,
    status,
    priority: 2,
    type: "task",
    labels: [],
    dependencies: [],
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    metadata: rank === undefined ? {} : { [RANK_KEY]: rank },
  };
}

function renderBoard(issues: Issue[], overrides: Partial<BoardProps> = {}) {
  const state = reduceBoard(INITIAL_BOARD_STATE, {
    type: "load-succeeded",
    issues,
    statuses: STATUSES,
    at: "2026-11-09T05:00:00",
  });
  const props: BoardProps = {
    view: boardView(state, { columnWidth: 10_000, rank: true }),
    rank: true,
    onSelect: vi.fn(),
    issueHref: (id) => `/issues/${id}`,
    onOpen: vi.fn(),
    onMove: vi.fn(),
    onReorder: vi.fn(),
    ...overrides,
  };
  render(<Board {...props} />);
  return props;
}

describe("Board", () => {
  it("should draw one column per bd status in core's order, each holding its cards", () => {
    renderBoard([issue("t-1", "open"), issue("t-2", "blocked"), issue("t-3", "closed")]);

    const columns = within(screen.getByRole("region", { name: "Board columns" })).getAllByRole(
      "region",
    );
    expect(columns.map((column) => column.getAttribute("data-status"))).toEqual([
      "open",
      "in_progress",
      "blocked",
      "deferred",
      "closed",
    ]);
    expect(within(columns[2] as HTMLElement).getByText("Title of t-2")).toBeTruthy();
  });

  it("should draw only the first 50 cards of a long column and reveal the rest on Show more", async () => {
    const many = Array.from({ length: 120 }, (_, i) => issue(`m-${i}`, "closed"));
    renderBoard(many);

    const column = () => screen.getByRole("region", { name: /^closed/ });
    expect(within(column()).getAllByRole("listitem")).toHaveLength(50);
    await userEvent.click(within(column()).getByRole("button", { name: "Show 50 more of 70" }));
    expect(within(column()).getAllByRole("listitem")).toHaveLength(100);
    await userEvent.click(within(column()).getByRole("button", { name: "Show 20 more of 20" }));
    expect(within(column()).getAllByRole("listitem")).toHaveLength(120);
    expect(within(column()).queryByRole("button", { name: /Show \d+ more/ })).toBeNull();
  });

  it("should draw only 10 cards at a time on a phone-width screen", async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width: 640px"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    try {
      const many = Array.from({ length: 25 }, (_, i) => issue(`n-${i}`, "closed"));
      renderBoard(many);

      const column = () => screen.getByRole("region", { name: /^closed/ });
      expect(within(column()).getAllByRole("listitem")).toHaveLength(10);
      await userEvent.click(within(column()).getByRole("button", { name: "Show 10 more of 15" }));
      expect(within(column()).getAllByRole("listitem")).toHaveLength(20);
    } finally {
      window.matchMedia = original;
    }
  });

  it("should keep the selected card drawn even when it sits past the cap", () => {
    const many = Array.from({ length: 60 }, (_, i) => issue(`s-${i}`, "closed"));
    renderBoard(many, { selectedId: "s-55" });

    expect(screen.getByText("Title of s-55")).toBeTruthy();
    expect(screen.queryByText("Title of s-54")).toBeNull();
  });

  it("should move a card to the status picked from its Move to menu", async () => {
    const props = renderBoard([issue("t-1", "open")]);

    await userEvent.click(screen.getByRole("button", { name: "Move to, t-1" }));
    const items = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(items).toEqual([
      "in_progress",
      "blocked",
      "deferred",
      "closed",
      "Up one place",
      "Down one place",
    ]);
    await userEvent.click(screen.getByRole("menuitem", { name: "blocked" }));

    expect(props.onMove).toHaveBeenCalledWith("t-1", "blocked");
  });

  it("should reorder a card one place down from its menu when rank is on", async () => {
    const props = renderBoard([issue("t-a", "open", "a0"), issue("t-b", "open", "a1")]);

    await userEvent.click(screen.getByRole("button", { name: "Move to, t-a" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Down one place" }));

    expect(props.onReorder).toHaveBeenCalledWith("t-a", 1);
  });

  it("should offer no reorder in the menu when rank is off", async () => {
    renderBoard([issue("t-1", "open")], { rank: false });

    await userEvent.click(screen.getByRole("button", { name: "Move to, t-1" }));

    expect(await screen.findAllByRole("menuitem")).toHaveLength(4);
    expect(screen.queryByRole("menuitem", { name: "Up one place" })).toBeNull();
  });
});

describe("dropOutcome", () => {
  const order = ["t-a", "t-b", "t-c"];
  const source = { kind: "card" as const, id: "t-c", status: "open" };

  it("should make a drop on another column a status move", () => {
    expect(dropOutcome(source, "in_progress", undefined, order)).toEqual({
      kind: "move",
      to: "in_progress",
    });
  });

  it("should make a drop on a card's top edge in its own column the slot before that card", () => {
    expect(dropOutcome(source, "open", { id: "t-b", edge: "top" }, order)).toEqual({
      kind: "reorder",
      index: 1,
    });
    expect(dropOutcome(source, "open", { id: "t-a", edge: "bottom" }, order)).toEqual({
      kind: "reorder",
      index: 1,
    });
  });

  it("should do nothing for a drop on its own column's background or on itself", () => {
    expect(dropOutcome(source, "open", undefined, order)).toBeUndefined();
    expect(dropOutcome(source, "open", { id: "t-c", edge: "top" }, order)).toBeUndefined();
  });
});
