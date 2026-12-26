import type { Issue } from "@beads-ui/core";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CurationRefusal, CurationReview, type CurationSource } from "../../src/index.ts";

const target = (key: string) => ({ store: "garden", key });

function task(id: string, title: string, over: Partial<Issue> = {}): Issue {
  return {
    id,
    title,
    status: "open",
    priority: 2,
    type: "task",
    labels: ["curation:review"],
    dependencies: [],
    metadata: {},
    createdAt: "2026-01-01T08:00:00Z",
    ...over,
  } as unknown as Issue;
}

const block = (over: object = {}) => ({
  curation: {
    schema: "curation/1",
    findings: [
      { kind: "near_duplicate", target: target("g-2"), score: 0.81, detail: "similarity" },
      { kind: "suggested_parent", target: target("g-9"), score: 5, detail: "anchor terms" },
    ],
    proposals: [],
    history: [],
    dismissed: [],
    ...over,
  },
});

function sourceOf(first: Issue, over: Partial<CurationSource> = {}) {
  const others = [task("g-2", "Water all ferns"), task("g-9", "Greenhouse"), task("g-3", "Shed")];
  return {
    list: vi.fn(async () => ({ rows: [{ repo: "garden", issue: first }], problems: [] })),
    read: vi.fn(async (_repo: string, id: string) => {
      const found = [first, ...others].find((one) => one.id === id);
      if (found === undefined) throw new Error(`no ${id}`);
      return found;
    }),
    decide: vi.fn(async () => undefined),
    ...over,
  } satisfies CurationSource;
}

const FERNS = task("g-1", "Water the ferns", { parent: "g-3", metadata: block() });

async function openCard(source: CurationSource) {
  render(<CurationReview source={source} />);
  fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
  return screen.findByRole("region", { name: "Possible duplicate of g-2" });
}

afterEach(cleanup);

describe("CurationReview", () => {
  it("should show each suggestion with its task and reason when a task is opened", async () => {
    const duplicate = await openCard(sourceOf(FERNS));
    expect(await within(duplicate).findByText(/Water all ferns/)).toBeTruthy();
    expect(within(duplicate).getByText(/81% alike/)).toBeTruthy();
    expect(screen.getByRole("region", { name: "Could belong under g-9" })).toBeTruthy();
  });

  it("should name itself and its count when it stands alone on a page", async () => {
    render(<CurationReview source={sourceOf(FERNS)} />);
    expect(await screen.findByRole("region", { name: "Curation suggestions (1)" })).toBeTruthy();
  });

  it("should say in the list what is proposed when a task has suggestions", async () => {
    render(<CurationReview source={sourceOf(FERNS)} />);
    const row = await screen.findByRole("button", { name: /Water the ferns/ });
    expect(row.textContent).toContain("Possible duplicate, Another parent");
  });

  it("should list one kind of suggestion when that kind is chosen", async () => {
    const moss = task("g-4", "Trim the moss", {
      metadata: block({
        findings: [{ kind: "near_duplicate", target: target("g-2"), score: 0.7 }],
      }),
    });
    const rows = [FERNS, moss].map((issue) => ({ repo: "garden", issue }));
    const source = sourceOf(FERNS, { list: vi.fn(async () => ({ rows, problems: [] })) });
    render(<CurationReview source={source} />);
    const kinds = await screen.findByRole("combobox", { name: "Kind of suggestion" });
    expect([...kinds.querySelectorAll("option")].map((one) => one.textContent)).toEqual([
      "All kinds (2)",
      "Another parent (1)",
      "Possible duplicate (1)",
    ]);
    fireEvent.change(kinds, { target: { value: "Another parent" } });
    expect(screen.getByRole("button", { name: /Water the ferns/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Trim the moss/ })).toBeNull();
  });

  it("should name a store by its last part when the app names it by its folder", async () => {
    const row = { repo: "/srv/stores/garden", issue: FERNS };
    const problems = ["A suggestion for /srv/stores/shed could not be read: line 3"];
    const source = sourceOf(FERNS, { list: vi.fn(async () => ({ rows: [row], problems })) });
    render(<CurationReview source={source} />);
    expect(await screen.findByText(/for shed could not be read: line 3/)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
    expect(await screen.findByText(/g-1, garden/)).toBeTruthy();
    expect(source.read).toHaveBeenCalledWith("/srv/stores/garden", "g-1");
  });

  it("should show one pane when nothing is flagged", async () => {
    const nothing = sourceOf(FERNS, { list: vi.fn(async () => ({ rows: [], problems: [] })) });
    render(<CurationReview source={nothing} />);
    expect(await screen.findByText("Nothing to tidy up.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Task to decide" })).toBeNull();
  });

  it("should name the other task in the history when it can be read", async () => {
    const row = {
      at: "2026-01-02T08:00:00Z",
      actor: "gardener",
      action: "approve",
      finding_kind: "near_duplicate",
      proposal_id: null,
      target: target("g-2"),
      rationale: "",
    };
    const issue = task("g-1", "Water the ferns", {
      metadata: block({ findings: [], history: [row] }),
    });
    render(<CurationReview source={sourceOf(issue)} />);
    fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
    expect(await screen.findByText(/Water all ferns/)).toBeTruthy();
  });

  it("should send the shown fields and read again when a duplicate is linked", async () => {
    const source = sourceOf(FERNS);
    const duplicate = await openCard(source);
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link them" }));
    await waitFor(() => expect(source.list).toHaveBeenCalledTimes(2));
    expect(source.decide).toHaveBeenCalledWith("garden", "g-1", {
      action: "approve",
      subject: { finding: { kind: "near_duplicate", target: target("g-2") } },
      note: "",
      shown: expect.objectContaining({ title: JSON.stringify("Water the ferns") }),
    });
  });

  it("should write no parent when it is changed without the confirm", async () => {
    const source = sourceOf(FERNS);
    await openCard(source);
    const parent = screen.getByRole("region", { name: "Could belong under g-9" });
    fireEvent.click(within(parent).getByRole("button", { name: "Change parent" }));
    expect(source.decide).not.toHaveBeenCalled();
    expect(within(parent).getByText("Parent now").nextElementSibling?.textContent).toContain("g-3");
    fireEvent.click(within(parent).getByRole("button", { name: "Move to g-9" }));
    await waitFor(() =>
      expect(source.decide).toHaveBeenCalledWith(
        "garden",
        "g-1",
        expect.objectContaining({ action: "reparent", from: "g-3", to: "g-9" }),
      ),
    );
  });

  it("should link the named task when another one is picked", async () => {
    const source = sourceOf(FERNS);
    const duplicate = await openCard(source);
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link another task" }));
    expect(within(duplicate).getByRole("button", { name: "Link it" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(within(duplicate).getByLabelText("Task to link"), {
      target: { value: "g-3" },
    });
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link it" }));
    await waitFor(() =>
      expect(source.decide).toHaveBeenCalledWith(
        "garden",
        "g-1",
        expect.objectContaining({ action: "relink", to: "g-3" }),
      ),
    );
  });

  it("should lock the card until it is read again when the task changed", async () => {
    const decide = vi.fn(async () => {
      throw new CurationRefusal("g-1 changed since this card was read: title", true);
    });
    const source = sourceOf(FERNS, { decide });
    const duplicate = await openCard(source);
    fireEvent.click(within(duplicate).getByRole("button", { name: "Not a duplicate" }));
    expect((await screen.findByRole("alert")).textContent).toContain("changed since");
    expect(within(duplicate).getByRole("button", { name: "Link them" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show it as it is now" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(within(duplicate).getByRole("button", { name: "Link them" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("should say the decision is saved when only the read after it fails", async () => {
    let away = false;
    const { read } = sourceOf(FERNS);
    const source = sourceOf(FERNS, {
      read: async (repo, id) => {
        if (away) throw new Error("store is away");
        return read(repo, id);
      },
    });
    const duplicate = await openCard(source);
    away = true;
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link them" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Your decision is saved.");
    expect(within(duplicate).getByRole("button", { name: "Link them" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("should lock the card and claim nothing when a failure leaves the write open", async () => {
    const decide = vi.fn().mockRejectedValue(new Error("bd took too long"));
    const duplicate = await openCard(sourceOf(FERNS, { decide }));
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link them" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Read this task again before you decide.");
    expect(alert.textContent).not.toContain("did not go through");
    expect(within(duplicate).getByRole("button", { name: "Link them" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("should tell a failed decision when its card was left before the answer", async () => {
    let fail: (error: Error) => void = () => undefined;
    const decide = vi.fn(() => new Promise<void>((_resolve, reject) => (fail = reject)));
    const moss = task("g-4", "Trim the moss", { metadata: block() });
    const list = async () => ({
      rows: [FERNS, moss].map((issue) => ({ repo: "garden", issue })),
      problems: [],
    });
    const duplicate = await openCard(sourceOf(FERNS, { decide, list }));
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link them" }));
    fireEvent.click(screen.getByRole("button", { name: /Trim the moss/ }));
    fail(new CurationRefusal("g-1 changed since this card was read", true));
    expect((await screen.findByText(/The decision on g-1/)).textContent).toContain("changed since");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(/The decision on g-1/)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Curation suggestions (2)" }),
    );
  });

  it("should send one decision and keep its card when it is pressed twice or picked again", async () => {
    const decide = vi.fn(() => new Promise<void>(() => undefined));
    const duplicate = await openCard(sourceOf(FERNS, { decide }));
    const link = within(duplicate).getByRole("button", { name: "Link them" });
    act(() => {
      link.click();
      link.click();
    });
    expect(decide).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Water the ferns/ }));
    expect(screen.getByRole("region", { name: "Possible duplicate of g-2" })).toBe(duplicate);
  });

  it("should keep the focus and say so when a decision is saved or a form is closed", async () => {
    const duplicate = await openCard(sourceOf(FERNS));
    fireEvent.click(within(duplicate).getByRole("button", { name: "Link another task" }));
    expect(document.activeElement).toBe(within(duplicate).getByLabelText("Task to link"));
    fireEvent.click(within(duplicate).getByRole("button", { name: "Cancel" }));
    expect(document.activeElement).toBe(duplicate);
    fireEvent.click(within(duplicate).getByRole("button", { name: "Not a duplicate" }));
    expect(await screen.findByText("Saved. Rejected.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Water the ferns" }));
  });

  it("should show the text before and after when a title is proposed", async () => {
    const proposal = {
      id: "p1",
      kind: "content",
      target: target("g-1"),
      payload: { title: "Water the ferns on Monday" },
      rationale: "the day is in the text",
      proposed_by: "agent:curation",
      proposed_at: "2026-01-02T08:00:00Z",
      state: "open",
    };
    const issue = task("g-1", "Water the ferns", {
      metadata: block({ findings: [], proposals: [proposal] }),
    });
    render(<CurationReview source={sourceOf(issue)} />);
    fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
    const card = await screen.findByRole("region", { name: "Clearer text" });
    expect(within(card).getByText("Title now").nextElementSibling?.textContent).toBe(
      "Water the ferns",
    );
    expect(within(card).getByText("Water the ferns on Monday")).toBeTruthy();
  });

  it("should say what failed when the list or a block cannot be read", async () => {
    const failing = sourceOf(FERNS, {
      list: vi.fn().mockRejectedValue(new Error("store is away")),
    });
    render(<CurationReview source={failing} />);
    expect((await screen.findByRole("alert")).textContent).toContain("store is away");
    cleanup();
    const broken = task("g-1", "Water the ferns", { metadata: { curation: { schema: "x" } } });
    render(<CurationReview source={sourceOf(broken)} />);
    fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("cannot be read");
  });

  it("should ask for a reason when a task is to be closed", async () => {
    const suggested = {
      id: "s1",
      kind: "close",
      target: target("g-1"),
      payload: {},
      rationale: "Nobody waters them.",
      proposed_by: "ai:curation-pass",
      proposed_at: "2026-01-02T08:00:00Z",
      state: "open",
      assessed: {
        changed: true,
        reasons: ["No fern is left"],
        sources: ["https://garden.example/ferns"],
      },
    };
    const source = sourceOf(
      task("g-1", "Water the ferns", { metadata: block({ findings: [], proposals: [suggested] }) }),
    );
    render(<CurationReview source={source} />);
    fireEvent.click(await screen.findByRole("button", { name: /Water the ferns/ }));
    const card = await screen.findByRole("region", { name: "Could be closed" });
    expect(within(card).getByText(/changed after the suggestion/)).toBeTruthy();
    expect(within(card).getByText("No fern is left")).toBeTruthy();
    expect(within(card).getByRole("link", { hidden: true }).getAttribute("href")).toBe(
      "https://garden.example/ferns",
    );

    fireEvent.click(within(card).getByRole("button", { name: "Close it" }));
    const submit = within(card).getByRole("button", { name: "Close the task" });
    expect(submit).toHaveProperty("disabled", true);
    fireEvent.change(within(card).getByLabelText(/Reason to close it/), {
      target: { value: "Given away" },
    });
    expect(submit).toHaveProperty("disabled", true);
    fireEvent.change(within(card).getByLabelText("Close as"), { target: { value: "stale" } });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(source.decide).toHaveBeenCalledWith(
        "garden",
        "g-1",
        expect.objectContaining({ action: "approve", note: "stale: Given away" }),
      ),
    );
  });
});
