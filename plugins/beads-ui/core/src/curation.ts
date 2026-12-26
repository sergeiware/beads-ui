import type { Issue, Priority } from "./model.js";

/** The metadata key holding an issue's curation block, and the label a flagged issue carries. */
export const CURATION_KEY = "curation";
export const CURATION_LABEL = "curation:review";
export const CURATION_SCHEMA = "curation/1";
/** Who a decision made on the page is recorded as. */
export const CURATION_OWNER = "human:owner";
export const CURATION_HISTORY_LIMIT = 20;
export const CURATION_NOTE_LIMIT = 500;

const FINDING_KINDS = [
  "exact_url_duplicate",
  "exact_content_duplicate",
  "near_duplicate",
  "suggested_relates_to",
  "suggested_parent",
  "missing_sections",
] as const;
export type CurationFindingKind = (typeof FINDING_KINDS)[number];

const PROPOSAL_KINDS = ["relates_to", "parent", "content", "status", "close", "priority"] as const;
export type CurationProposalKind = (typeof PROPOSAL_KINDS)[number];

const PROPOSAL_STATES = ["open", "approved", "rejected"] as const;
export type CurationProposalState = (typeof PROPOSAL_STATES)[number];

/** Another issue, as the block names it: `store` is the writer's own name for the store. */
export interface CurationTarget {
  store: string;
  key: string;
}

/** The rows keep the block's own field names, so a rewritten block is the one that was read. */
export interface CurationFinding {
  kind: CurationFindingKind;
  target: CurationTarget | null;
  score: number | null;
  detail: string;
}

export interface CurationProposal {
  id: string;
  kind: CurationProposalKind;
  target: CurationTarget;
  payload: Record<string, unknown>;
  rationale: string;
  proposed_by: string;
  proposed_at: string;
  state: CurationProposalState;
  /** Set on a suggestion from a file, which is not in the store until it is decided. */
  assessed?: CurationAssessment;
}

/** What the tool that wrote a suggestion file said of one suggestion. */
export interface CurationAssessment {
  /** Whether the task changed after it was assessed. */
  changed: boolean;
  reasons: string[];
  sources: string[];
}

/** One line of a suggestion file. */
export interface CurationSuggestion {
  task: string;
  taskUpdatedAt: string;
  proposal: Omit<CurationProposal, "assessed">;
  reasons: string[];
  sources: string[];
}

export const CURATION_SUGGESTION_SCHEMA = "curation-suggestion/1";

export interface CurationHistoryRow {
  at: string;
  actor: string;
  action: string;
  proposal_id: string | null;
  finding_kind: CurationFindingKind | null;
  target: CurationTarget | null;
  rationale: string;
}

export interface CurationDismissal {
  kind: CurationFindingKind;
  target: CurationTarget | null;
  at: string;
  actor: string;
}

export interface CurationBlock {
  schema: typeof CURATION_SCHEMA;
  findings: CurationFinding[];
  proposals: CurationProposal[];
  history: CurationHistoryRow[];
  dismissed: CurationDismissal[];
}

export type CurationRead =
  | { state: "none" }
  | { state: "ok"; block: CurationBlock }
  | { state: "malformed"; problem: string };

type Row = Record<string, unknown>;

class Malformed extends Error {}

const isRow = (value: unknown): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function rowAt(value: unknown, path: string): Row {
  if (!isRow(value)) throw new Malformed(`${path} is not an object`);
  return value;
}

function rowsAt(value: unknown, path: string): Row[] {
  if (!Array.isArray(value)) throw new Malformed(`${path} is not a list`);
  return value.map((row, index) => rowAt(row, `${path}[${index}]`));
}

function textAt(row: Row, key: string, path: string): string {
  const value = row[key];
  if (typeof value !== "string") throw new Malformed(`${path}.${key} is not text`);
  return value;
}

function oneOf<T extends string>(allowed: readonly T[], row: Row, key: string, path: string): T {
  const value = textAt(row, key, path);
  const known = allowed.find((name) => name === value);
  if (known === undefined) throw new Malformed(`${path}.${key} is ${JSON.stringify(value)}`);
  return known;
}

function targetAt(row: Row, path: string): CurationTarget {
  const target = rowAt(row.target, `${path}.target`);
  return {
    store: textAt(target, "store", `${path}.target`),
    key: textAt(target, "key", `${path}.target`),
  };
}

const targetOrNull = (row: Row, path: string): CurationTarget | null =>
  row.target === null ? null : targetAt(row, path);

function parseBlock(value: unknown): CurationBlock {
  const raw = rowAt(value, CURATION_KEY);
  if (raw.schema !== CURATION_SCHEMA) {
    throw new Malformed(`${CURATION_KEY}.schema is ${JSON.stringify(raw.schema)}`);
  }
  const findings = rowsAt(raw.findings, "findings").map((row, index) => {
    const path = `findings[${index}]`;
    const { score } = row;
    if (score !== null && typeof score !== "number") {
      throw new Malformed(`${path}.score is not a number`);
    }
    return {
      kind: oneOf(FINDING_KINDS, row, "kind", path),
      target: targetOrNull(row, path),
      score,
      detail: textAt(row, "detail", path),
    };
  });
  const proposals = rowsAt(raw.proposals, "proposals").map((row, index) => {
    const path = `proposals[${index}]`;
    return {
      ...row,
      id: textAt(row, "id", path),
      kind: oneOf(PROPOSAL_KINDS, row, "kind", path),
      target: targetAt(row, path),
      payload: rowAt(row.payload, `${path}.payload`),
      rationale: textAt(row, "rationale", path),
      proposed_by: textAt(row, "proposed_by", path),
      proposed_at: textAt(row, "proposed_at", path),
      state: oneOf(PROPOSAL_STATES, row, "state", path),
    };
  });
  const history = rowsAt(raw.history, "history").map((row, index) => {
    const path = `history[${index}]`;
    return {
      ...row,
      at: textAt(row, "at", path),
      actor: textAt(row, "actor", path),
      action: textAt(row, "action", path),
      proposal_id: row.proposal_id === null ? null : textAt(row, "proposal_id", path),
      finding_kind:
        row.finding_kind === null ? null : oneOf(FINDING_KINDS, row, "finding_kind", path),
      target: targetOrNull(row, path),
      rationale: textAt(row, "rationale", path),
    };
  });
  const dismissed = rowsAt(raw.dismissed, "dismissed").map((row, index) => {
    const path = `dismissed[${index}]`;
    return {
      kind: oneOf(FINDING_KINDS, row, "kind", path),
      target: targetOrNull(row, path),
      at: textAt(row, "at", path),
      actor: textAt(row, "actor", path),
    };
  });
  return { ...raw, schema: CURATION_SCHEMA, findings, proposals, history, dismissed };
}

/** The issue's curation block, or the first field that keeps it from being read. */
export function readCuration(issue: Issue): CurationRead {
  const value = issue.metadata[CURATION_KEY];
  if (value === undefined || value === null) return { state: "none" };
  try {
    return { state: "ok", block: parseBlock(value) };
  } catch (error) {
    if (error instanceof Malformed) return { state: "malformed", problem: error.message };
    throw error;
  }
}

const isText = (value: unknown): value is string => typeof value === "string";

const textsOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isText) : []);

const time = (at: string): number => new Date(at).getTime();

function suggestionOf(line: string): CurationSuggestion {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    throw new Malformed("not JSON");
  }
  const row = rowAt(value, "the line");
  if (row.schema !== CURATION_SUGGESTION_SCHEMA) {
    throw new Malformed(`schema is ${JSON.stringify(row.schema)}`);
  }
  const at = (key: string) => textAt(row, key, "the line");
  const task = at("task");
  const taskUpdatedAt = at("task_updated_at");
  if (Number.isNaN(time(taskUpdatedAt))) throw new Malformed("task_updated_at is not a time");
  const kind = oneOf(PROPOSAL_KINDS, row, "kind", "the line");
  const named = targetOrNull(row, "the line");
  if (named === null && (kind === "relates_to" || kind === "parent")) {
    throw new Malformed(`${kind} names no target`);
  }
  const rationale = at("rationale");
  const problem = curationNoteProblem(rationale);
  if (problem !== undefined) throw new Malformed(problem.replace("the note", "rationale"));
  const assessment = isRow(row.assessment) ? row.assessment : {};
  return {
    task,
    taskUpdatedAt,
    proposal: {
      id: at("id"),
      kind,
      target: named ?? { store: at("store"), key: task },
      payload: rowAt(row.payload, "payload"),
      rationale,
      proposed_by: at("proposed_by"),
      proposed_at: at("proposed_at"),
      state: "open",
    },
    reasons: textsOf(assessment.reasons),
    sources: textsOf(assessment.sources),
  };
}

/** The suggestions of a JSON Lines file, and one problem for each line that cannot be read. */
export function parseSuggestions(text: string): {
  suggestions: CurationSuggestion[];
  problems: string[];
} {
  const suggestions = new Map<string, CurationSuggestion>();
  const problems: string[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    if (line.trim() === "") continue;
    try {
      const suggestion = suggestionOf(line);
      suggestions.set(suggestion.proposal.id, suggestion);
    } catch (error) {
      if (!(error instanceof Malformed)) throw error;
      problems.push(`line ${index + 1}: ${error.message}`);
    }
  }
  return { suggestions: [...suggestions.values()], problems };
}

/**
 * The issue with the suggestions made for it as open proposals of its block, leaving out each one
 * the block already holds or its history names. A block that cannot be read is left as it is.
 */
export function withSuggestions(issue: Issue, suggestions: readonly CurationSuggestion[]): Issue {
  const read = readCuration(issue);
  if (read.state === "malformed") return issue;
  const block: CurationBlock =
    read.state === "ok"
      ? read.block
      : { schema: CURATION_SCHEMA, findings: [], proposals: [], history: [], dismissed: [] };
  const known = new Set([
    ...block.proposals.map(({ id }) => id),
    ...block.history.map((row) => row.proposal_id),
  ]);
  const added = suggestions.filter(
    ({ task, proposal }) => task === issue.id && !known.has(proposal.id),
  );
  if (added.length === 0) return issue;
  const proposals = added.map(({ proposal, taskUpdatedAt, reasons, sources }) => ({
    ...proposal,
    assessed: { changed: time(issue.updatedAt) > time(taskUpdatedAt), reasons, sources },
  }));
  return {
    ...issue,
    metadata: {
      ...issue.metadata,
      [CURATION_KEY]: { ...block, proposals: [...block.proposals, ...proposals] },
    },
  };
}

/** Whether the block still asks for a decision; missing sections alone do not. */
export function curationNeedsReview(block: CurationBlock): boolean {
  return (
    block.findings.some((finding) => finding.kind !== "missing_sections") ||
    block.proposals.some((proposal) => proposal.state === "open")
  );
}

/** Whether the Review view lists the issue for curation: by its label, or by an undecided block. */
export function isCurationFlagged(issue: Issue): boolean {
  if (issue.labels.includes(CURATION_LABEL)) return true;
  const read = readCuration(issue);
  return read.state === "ok" && curationNeedsReview(read.block);
}

const SHOWN_FIELDS = [
  ["title", (issue: Issue) => issue.title],
  ["description", (issue: Issue) => issue.description],
  ["acceptance criteria", (issue: Issue) => issue.acceptanceCriteria],
  ["design", (issue: Issue) => issue.design],
  ["notes", (issue: Issue) => issue.notes],
  ["status", (issue: Issue) => issue.status],
  ["priority", (issue: Issue) => issue.priority],
  ["type", (issue: Issue) => issue.type],
  ["assignee", (issue: Issue) => issue.assignee],
  ["parent", (issue: Issue) => issue.parent],
  ["labels", (issue: Issue) => [...issue.labels].sort()],
  ["links", (issue: Issue) => issue.dependencies.map(({ type, id }) => `${type} ${id}`).sort()],
  ["curation", (issue: Issue) => issue.metadata[CURATION_KEY]],
] as const;

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (!isRow(value)) return value === undefined || value === "" ? null : value;
  return Object.keys(value)
    .sort()
    .map((key) => [key, stable(value[key])]);
}

/** What a card showed of an issue, field by field, for the write to compare with the store. */
export function curationShown(issue: Issue): Record<string, string> {
  return Object.fromEntries(
    SHOWN_FIELDS.map(([name, read]) => [name, JSON.stringify(stable(read(issue)))]),
  );
}

/** The fields whose value is no longer the one `shown` holds; a field `shown` lacks counts. */
export function curationChanges(shown: Readonly<Record<string, unknown>>, now: Issue): string[] {
  const current = curationShown(now);
  return Object.keys(current).filter((name) => shown[name] !== current[name]);
}

export type CurationSubject =
  | { proposal: string }
  | { finding: { kind: CurationFindingKind; target: CurationTarget | null } };

/**
 * One decision on a card. `relink` links the issue to `to` in place of the suggested target.
 * `reparent` moves it from the parent `from` to `to`, each `""` for none; a parent changes only
 * this way, so the page has shown both.
 */
export type CurationDecision =
  | { action: "approve" | "reject"; subject: CurationSubject; note: string }
  | { action: "relink"; subject: CurationSubject; note: string; to: string }
  | { action: "reparent"; subject: CurationSubject; note: string; from: string; to: string };

/** The issue fields a decision sets, beside the block itself. */
export interface CurationFields {
  title?: string;
  description?: string;
  acceptanceCriteria?: string;
  design?: string;
  status?: string;
  priority?: Priority;
  parent?: string;
}

export interface CurationWrite {
  block: CurationBlock;
  fields: CurationFields;
  /** Whether the review label goes, because nothing in the block is undecided any more. */
  settled: boolean;
  /** The issue to link with `relates-to`, when it is not linked yet. */
  link?: string;
  /** The reason to close the issue with. */
  close?: string;
}

export type CurationOutcome =
  | { ok: true; value: CurationWrite }
  | { ok: false; error: { kind: "invalid" | "stale"; message: string } };

const NOTE_RULES: readonly [RegExp, string][] = [
  [/@/, "an @ sign"],
  [/(?:^|[\s"'(=:])(?:~|\.{1,2})?\/[^\s/]+(?:\/|$|\s)/, "a file path"],
  [/(?:\b[A-Za-z]:)?\\/, "a file path"],
  [
    /\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i,
    "a host, address or file name",
  ],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/, "a host, address or file name"],
  [/\blocalhost\b/i, "a host, address or file name"],
];

/** Why a note cannot go in the block, whose text holds no address, host name or file path. */
export function curationNoteProblem(note: string): string | undefined {
  if (note.length > CURATION_NOTE_LIMIT) {
    return `the note is longer than ${CURATION_NOTE_LIMIT} characters`;
  }
  const broken = NOTE_RULES.find(([pattern]) => pattern.test(note));
  return broken === undefined ? undefined : `the note holds ${broken[1]}; leave it out`;
}

const CONTENT_FIELDS = {
  title: "title",
  description: "description",
  acceptance_criteria: "acceptanceCriteria",
  design: "design",
} as const satisfies Record<string, keyof CurationFields>;

const CLOSED = "closed";

const sameTarget = (a: CurationTarget | null, b: CurationTarget | null): boolean =>
  a === null || b === null ? a === b : a.store === b.store && a.key === b.key;

const refuse = (message: string, kind: "invalid" | "stale" = "invalid"): CurationOutcome => ({
  ok: false,
  error: { kind, message },
});

type Suggestion = "link" | "parent" | "content" | "status" | "close" | "priority" | "sections";

const FINDING_SUGGESTS: Readonly<Record<CurationFindingKind, Suggestion>> = {
  exact_url_duplicate: "link",
  exact_content_duplicate: "link",
  near_duplicate: "link",
  suggested_relates_to: "link",
  suggested_parent: "parent",
  missing_sections: "sections",
};

const PROPOSAL_SUGGESTS: Readonly<Record<CurationProposalKind, Suggestion>> = {
  relates_to: "link",
  parent: "parent",
  content: "content",
  status: "status",
  close: "close",
  priority: "priority",
};

/** The decisions a finding or proposal of `kind` takes, in the order a card offers them. */
export function curationActions(
  kind: CurationFindingKind | CurationProposalKind,
): CurationDecision["action"][] {
  const suggests = { ...FINDING_SUGGESTS, ...PROPOSAL_SUGGESTS }[kind];
  if (suggests === "link") return ["approve", "relink", "reject"];
  if (suggests === "parent") return ["reparent", "reject"];
  return suggests === "sections" ? ["reject"] : ["approve", "reject"];
}

function contentFields(payload: Row): CurationFields | string {
  const fields: CurationFields = {};
  for (const [key, value] of Object.entries(payload)) {
    const field = Object.hasOwn(CONTENT_FIELDS, key)
      ? CONTENT_FIELDS[key as keyof typeof CONTENT_FIELDS]
      : undefined;
    if (field === undefined)
      return `the proposal sets ${JSON.stringify(key)}, which this page does not write`;
    if (typeof value !== "string" || (field === "title" && value.trim() === "")) {
      return `the proposal's ${key} is not text`;
    }
    fields[field] = value;
  }
  return Object.keys(fields).length === 0 ? "the proposal changes no field" : fields;
}

function statusFields(payload: Row): CurationFields | string {
  const { status } = payload;
  if (typeof status !== "string" || status === "") return "the proposal names no status";
  if (status === CLOSED) return "close the task from its own page, where a reason is given";
  return { status };
}

function priorityFields(payload: Row): CurationFields | string {
  const { priority } = payload;
  return priority === 0 || priority === 1 || priority === 2 || priority === 3 || priority === 4
    ? { priority }
    : "the proposal names no priority from 0 to 4";
}

const FIELDS_OF = {
  content: contentFields,
  status: statusFields,
  priority: priorityFields,
} as const satisfies Partial<Record<CurationProposalKind, unknown>>;

const setsFields = (kind: string | undefined): kind is keyof typeof FIELDS_OF =>
  kind !== undefined && Object.hasOwn(FIELDS_OF, kind);

/**
 * The write a decision makes to `issue`, stamped `at`. A decided finding leaves the findings and
 * joins the dismissed ones, so a later sweep does not raise it again; a decided proposal keeps its
 * place with its new state. A suggestion from a file joins the block only once it is decided. Every
 * decision adds one history row.
 */
export function decideCuration(
  issue: Issue,
  decision: CurationDecision,
  at: string,
): CurationOutcome {
  const read = readCuration(issue);
  if (read.state === "malformed")
    return refuse(`the curation block is unreadable: ${read.problem}`);
  if (read.state === "none") return refuse("the task has no curation block any more", "stale");
  const { block } = read;
  const noteProblem = curationNoteProblem(decision.note);
  if (noteProblem !== undefined) return refuse(noteProblem);

  const { subject } = decision;
  const proposal =
    "proposal" in subject
      ? block.proposals.find((row) => row.id === subject.proposal && row.state === "open")
      : undefined;
  const finding =
    "finding" in subject
      ? block.findings.find(
          (row) =>
            row.kind === subject.finding.kind && sameTarget(row.target, subject.finding.target),
        )
      : undefined;
  const found = proposal ?? finding;
  if (found === undefined)
    return refuse("this suggestion was already decided or withdrawn", "stale");

  const { action } = decision;
  if (!curationActions(found.kind).includes(action)) {
    return refuse(`${action} does not apply to ${found.kind}`);
  }

  let fields: CurationFields = {};
  let link: string | undefined;
  let close: string | undefined;
  let { target } = found;
  if (decision.action === "reparent") {
    const { from, to } = decision;
    if (from !== (issue.parent ?? "")) {
      return refuse(`the parent is now ${issue.parent ?? "none"}, not ${from || "none"}`, "stale");
    }
    if (to === from) return refuse(`the parent is already ${to || "none"}`);
    if (to === issue.id) return refuse("a task cannot be its own parent");
    fields = { parent: to };
    target =
      to === "" ? null : to === target?.key ? target : { store: target?.store ?? "", key: to };
  } else if (action === "approve" && proposal !== undefined && setsFields(proposal.kind)) {
    const read = FIELDS_OF[proposal.kind](proposal.payload);
    if (typeof read === "string") return refuse(read);
    fields = read;
  } else if (action === "approve" && proposal?.kind === "close") {
    if (decision.note === "") return refuse("closing a task needs a reason");
    if (issue.status === CLOSED) return refuse("the task is already closed", "stale");
    close = decision.note;
  } else if (action !== "reject") {
    const to = decision.action === "relink" ? decision.to : target?.key;
    if (to === undefined || to === "") return refuse("the suggestion names no task to link");
    if (to === issue.id) return refuse("a task cannot link to itself");
    if (to !== target?.key) target = { store: target?.store ?? "", key: to };
    if (!issue.dependencies.some((one) => one.type === "relates-to" && one.id === to)) link = to;
  }

  const next: CurationBlock = {
    ...block,
    findings: block.findings.filter((row) => row !== finding),
    proposals: block.proposals
      .filter((row) => row === proposal || row.assessed === undefined)
      .map((row) => {
        if (row !== proposal) return row;
        const { assessed: _, ...kept } = row;
        return { ...kept, state: action === "reject" ? "rejected" : "approved" };
      }),
    dismissed:
      finding === undefined
        ? block.dismissed
        : [
            ...block.dismissed,
            { kind: finding.kind, target: finding.target, at, actor: CURATION_OWNER },
          ],
    history: [
      ...block.history,
      {
        at,
        actor: CURATION_OWNER,
        action,
        proposal_id: proposal?.id ?? null,
        finding_kind: finding?.kind ?? null,
        target,
        rationale: decision.note,
      },
    ].slice(-CURATION_HISTORY_LIMIT),
  };
  return {
    ok: true,
    value: {
      block: next,
      fields,
      settled: !curationNeedsReview(next),
      ...(link === undefined ? {} : { link }),
      ...(close === undefined ? {} : { close }),
    },
  };
}
