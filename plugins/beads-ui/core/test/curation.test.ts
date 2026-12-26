import { describe, expect, test } from "claude-code/testing";
import {
  type CurationBlock,
  type CurationDecision,
  curationActions,
  curationChanges,
  curationNoteProblem,
  curationShown,
  decideCuration,
  type Issue,
  isCurationFlagged,
  parseSuggestions,
  readCuration,
  withSuggestions,
} from "../src/index.js";

const AT = "2026-10-05T09:00:00Z";
const target = (key: string) => ({ store: "garden", key });

const block = (extra: Partial<CurationBlock> = {}): CurationBlock => ({
  schema: "curation/1",
  findings: [],
  proposals: [],
  history: [],
  dismissed: [],
  ...extra,
});

const issue = (curation: unknown, extra: Partial<Issue> = {}): Issue => ({
  id: "gd-1",
  title: "Water the ferns",
  status: "open",
  priority: 2,
  type: "task",
  labels: ["curation:review"],
  dependencies: [],
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-02T00:00:00Z",
  metadata: curation === undefined ? {} : { curation },
  ...extra,
});

const near = {
  kind: "near_duplicate" as const,
  target: target("gd-2"),
  score: 0.91,
  detail: "title and body share 9 of 10 terms",
};
const parent = {
  kind: "suggested_parent" as const,
  target: target("gd-9"),
  score: 0.7,
  detail: "",
};
const proposal = (kind: "relates_to" | "parent" | "content" | "status", payload = {}) => ({
  id: "p1",
  kind,
  target: target("gd-3"),
  payload,
  rationale: "same bed",
  proposed_by: "ai:curation-pass",
  proposed_at: "2026-10-04T00:00:00Z",
  state: "open" as const,
});

const nearSubject = { finding: { kind: near.kind, target: near.target } };

function decided(from: Issue, decision: CurationDecision) {
  const outcome = decideCuration(from, decision, AT);
  if (!outcome.ok) throw new Error(outcome.error.message);
  return outcome.value;
}

function refused(from: Issue, decision: CurationDecision) {
  const outcome = decideCuration(from, decision, AT);
  if (outcome.ok) throw new Error("the decision was not refused");
  return outcome.error;
}

describe("reading a curation block", () => {
  test("should name the field at fault when the block is malformed", () => {
    expect(readCuration(issue(undefined))).toEqual({ state: "none" });
    expect(readCuration(issue({ ...block(), schema: "curation/2" }))).toEqual({
      state: "malformed",
      problem: 'curation.schema is "curation/2"',
    });
    expect(readCuration(issue({ ...block(), findings: [{ ...near, kind: "odd" }] }))).toEqual({
      state: "malformed",
      problem: 'findings[0].kind is "odd"',
    });
  });

  test("should keep fields it does not know when it reads a block", () => {
    const extra = { ...block({ proposals: [proposal("parent")] }), written_by: "sweep" };
    expect(readCuration(issue(extra))).toEqual({ state: "ok", block: extra });
  });

  test("should flag an issue by its label or by an undecided block", () => {
    const missing = { kind: "missing_sections" as const, target: null, score: null, detail: "" };
    expect(isCurationFlagged(issue(undefined))).toBe(true);
    expect(isCurationFlagged(issue(block({ findings: [near] }), { labels: [] }))).toBe(true);
    expect(isCurationFlagged(issue(block({ findings: [missing] }), { labels: [] }))).toBe(false);
  });
});

describe("the fields a card drew", () => {
  test("should name each field that changed and no other", () => {
    const drawn = issue(block({ findings: [near] }), { description: "twice a week" });
    const shown = curationShown(drawn);
    expect(curationChanges(shown, { ...drawn, updatedAt: "2026-10-03T00:00:00Z" })).toEqual([]);
    expect(
      curationChanges(shown, { ...drawn, description: "daily", parent: "gd-9", metadata: {} }),
    ).toEqual(["description", "parent", "curation"]);
    expect(curationChanges({}, drawn).length).toBeGreaterThan(10);
  });
});

describe("a decision", () => {
  test("should link the target and settle the finding when a duplicate is approved", () => {
    const write = decided(issue(block({ findings: [near] })), {
      action: "approve",
      subject: nearSubject,
      note: "same plants",
    });
    expect(write.link).toBe("gd-2");
    expect(write.settled).toBe(true);
    expect(write.fields).toEqual({});
    expect(write.block).toEqual(
      block({
        dismissed: [{ kind: "near_duplicate", target: near.target, at: AT, actor: "human:owner" }],
        history: [
          {
            at: AT,
            actor: "human:owner",
            action: "approve",
            proposal_id: null,
            finding_kind: "near_duplicate",
            target: near.target,
            rationale: "same plants",
          },
        ],
      }),
    );
  });

  test("should add no second link when the tasks are already linked", () => {
    const linked = issue(block({ findings: [near] }), {
      dependencies: [{ type: "relates-to", id: "gd-2" }],
    });
    expect(
      decided(linked, { action: "approve", subject: nearSubject, note: "" }).link,
    ).toBeUndefined();
  });

  test("should link the chosen task and keep the suggested one settled when relinked", () => {
    const write = decided(issue(block({ findings: [near] })), {
      action: "relink",
      subject: nearSubject,
      note: "",
      to: "gd-4",
    });
    expect(write.link).toBe("gd-4");
    expect(write.block.dismissed[0]?.target).toEqual(target("gd-2"));
    expect(write.block.history[0]?.target).toEqual(target("gd-4"));
  });

  test("should write nothing but the block when a proposal is rejected", () => {
    const write = decided(issue(block({ proposals: [proposal("relates_to")], findings: [near] })), {
      action: "reject",
      subject: { proposal: "p1" },
      note: "",
    });
    expect(write.link).toBeUndefined();
    expect(write.fields).toEqual({});
    expect(write.block.proposals[0]?.state).toBe("rejected");
    expect(write.block.history[0]?.proposal_id).toBe("p1");
    expect(write.settled).toBe(false);
  });

  test("should move the parent only through a reparent that names the current one", () => {
    const from = issue(block({ findings: [parent] }), { parent: "gd-8" });
    const subject = { finding: { kind: parent.kind, target: parent.target } };
    const move = { action: "reparent" as const, subject, note: "" };
    expect(decided(from, { ...move, from: "gd-8", to: "gd-9" }).fields).toEqual({ parent: "gd-9" });
    expect(decided(from, { ...move, from: "gd-8", to: "" }).fields).toEqual({ parent: "" });
    expect(refused(from, { ...move, from: "", to: "gd-9" })).toEqual({
      kind: "stale",
      message: "the parent is now gd-8, not none",
    });
    expect(refused(from, { ...move, from: "gd-8", to: "gd-1" }).kind).toBe("invalid");
    expect(refused(from, { action: "approve", subject, note: "" }).message).toBe(
      "approve does not apply to suggested_parent",
    );
  });

  test("should set the text or status a proposal carries and refuse any other field", () => {
    const approve = { action: "approve" as const, subject: { proposal: "p1" }, note: "" };
    const content = (payload: object) =>
      issue(block({ proposals: [proposal("content", payload)] }));
    expect(
      decided(content({ title: "Water all ferns", acceptance_criteria: "Soil is damp" }), approve)
        .fields,
    ).toEqual({ title: "Water all ferns", acceptanceCriteria: "Soil is damp" });
    expect(refused(content({ assignee: "someone" }), approve).kind).toBe("invalid");
    expect(refused(content({ toString: "x" }), approve).kind).toBe("invalid");
    expect(refused(content({}), approve).kind).toBe("invalid");
    const status = (to: string) =>
      issue(block({ proposals: [proposal("status", { status: to })] }));
    expect(decided(status("deferred"), approve).fields).toEqual({ status: "deferred" });
    expect(refused(status("closed"), approve).kind).toBe("invalid");
  });

  test("should answer stale when the suggestion was decided already", () => {
    const rejected = { ...proposal("relates_to"), state: "rejected" as const };
    const again = { action: "approve" as const, subject: { proposal: "p1" }, note: "" };
    expect(refused(issue(block({ proposals: [rejected] })), again).kind).toBe("stale");
    expect(refused(issue(undefined), again).kind).toBe("stale");
  });

  test("should keep the newest 20 history rows", () => {
    const row = {
      at: "2026-10-01T00:00:00Z",
      actor: "check:beads-curate",
      action: "flag",
      proposal_id: null,
      finding_kind: null,
      target: null,
      rationale: "",
    };
    const history = Array.from({ length: 20 }, (_, index) => ({ ...row, rationale: `r${index}` }));
    const write = decided(issue(block({ findings: [near], history })), {
      action: "reject",
      subject: nearSubject,
      note: "",
    });
    expect(write.block.history.length).toBe(20);
    expect(write.block.history[0]?.rationale).toBe("r1");
    expect(write.block.history[19]?.action).toBe("reject");
  });

  test("should refuse a note that holds an address, a host name or a file path", () => {
    expect(curationNoteProblem("the ferns and the moss, see gd-2")).toBeUndefined();
    for (const note of ["ask me@home", "see /srv/plants/list", "on shed.example.org", "10.0.0.7"]) {
      expect(curationNoteProblem(note)).toBeDefined();
    }
    expect(curationNoteProblem("x".repeat(501))).toBeDefined();
  });

  test("should offer the decisions a suggestion takes", () => {
    expect(curationActions("near_duplicate")).toEqual(["approve", "relink", "reject"]);
    expect(curationActions("parent")).toEqual(["reparent", "reject"]);
    expect(curationActions("missing_sections")).toEqual(["reject"]);
  });
});

describe("suggestions from a file", () => {
  const line = (extra: object = {}) =>
    JSON.stringify({
      schema: "curation-suggestion/1",
      id: "s1",
      store: "garden",
      task: "gd-1",
      task_updated_at: "2026-10-02T00:00:00Z",
      kind: "close",
      target: null,
      payload: {},
      rationale: "The ferns were given away.",
      proposed_by: "ai:curation-pass",
      proposed_at: "2026-10-03T00:00:00Z",
      assessment: { reasons: ["No fern is left"], sources: ["https://garden.example/ferns"] },
      ...extra,
    });
  const from = (...lines: string[]) => parseSuggestions(lines.join("\n")).suggestions;
  const approve = { action: "approve", subject: { proposal: "s1" } } as const;

  test("should keep the other lines when one cannot be read", () => {
    const read = parseSuggestions(
      ["{", line(), "", line({ id: "s2", kind: "parent" }), line({ id: "s3", kind: "burn" })].join(
        "\n",
      ),
    );
    expect(read.suggestions.map(({ proposal }) => proposal.id)).toEqual(["s1"]);
    expect(read.problems).toEqual([
      "line 1: not JSON",
      "line 4: parent names no target",
      'line 5: the line.kind is "burn"',
    ]);
  });

  test("should refuse a line when its text names a file path", () => {
    const { suggestions, problems } = parseSuggestions(line({ rationale: "see /srv/plan here" }));
    expect(suggestions).toEqual([]);
    expect(problems).toEqual(["line 1: rationale holds a file path; leave it out"]);
  });

  test("should flag an issue when a suggestion names it, and leave others alone", () => {
    const plain = issue(undefined, { labels: [] });
    expect(isCurationFlagged(plain)).toBe(false);
    expect(isCurationFlagged(withSuggestions(plain, from(line())))).toBe(true);
    expect(withSuggestions({ ...plain, id: "gd-5" }, from(line()))).toEqual({
      ...plain,
      id: "gd-5",
    });
  });

  test("should hide a suggestion when it was decided before", () => {
    const plain = issue(undefined);
    const shown = withSuggestions(plain, from(line()));
    const { block: next } = decided(shown, { ...approve, action: "reject", note: "" });
    const after = issue(next);
    expect(withSuggestions(after, from(line()))).toEqual(after);
  });

  test("should say that the task changed when it was updated after the assessment", () => {
    const changed = (updatedAt: string) => {
      const read = readCuration(withSuggestions(issue(undefined, { updatedAt }), from(line())));
      return read.state === "ok" && read.block.proposals[0]?.assessed?.changed;
    };
    expect(changed("2026-10-02T00:00:00.000Z")).toBe(false);
    expect(changed("2026-10-02T00:00:01Z")).toBe(true);
  });

  test("should store only the decided suggestion when others are still open", () => {
    const shown = withSuggestions(
      issue(block({ proposals: [proposal("status", { status: "deferred" })] })),
      from(line({ kind: "priority", payload: { priority: 4 } }), line({ id: "s2" })),
    );
    const write = decided(shown, { ...approve, note: "" });
    expect(write.fields).toEqual({ priority: 4 });
    expect(write.block.proposals.map(({ id, state }) => [id, state])).toEqual([
      ["p1", "open"],
      ["s1", "approved"],
    ]);
    expect(write.block.proposals[1]).not.toHaveProperty("assessed");
  });

  test("should close only when a reason is given", () => {
    const shown = withSuggestions(issue(undefined), from(line()));
    expect(refused(shown, { ...approve, note: "" }).message).toContain("reason");
    expect(decided(shown, { ...approve, note: "Given away" })).toMatchObject({
      close: "Given away",
      fields: {},
    });
  });

  test("should refuse a priority when it is out of range", () => {
    const shown = withSuggestions(
      issue(undefined),
      from(line({ kind: "priority", payload: { priority: 9 } })),
    );
    expect(refused(shown, { ...approve, note: "" }).kind).toBe("invalid");
  });
});
