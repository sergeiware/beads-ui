import {
  type CurationAssessment,
  type CurationDecision,
  type CurationHistoryRow,
  type CurationSubject,
  type CurationTarget,
  curationActions,
  curationNoteProblem,
  curationShown,
  DEFAULT_CLOSE_REASON_CLASSES,
  type Issue,
  readCuration,
} from "@beads-ui/core";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { CurationRefusal, type CurationSource } from "./types.ts";

interface Suggestion {
  key: string;
  kind: Parameters<typeof curationActions>[0];
  subject: CurationSubject;
  target: CurationTarget | null;
  why: string;
  payload: Record<string, unknown>;
  assessed?: CurationAssessment | undefined;
}

const HEADINGS: Readonly<Record<Suggestion["kind"], string>> = {
  exact_url_duplicate: "Same source as",
  exact_content_duplicate: "Same text as",
  near_duplicate: "Possible duplicate of",
  suggested_relates_to: "Related to",
  suggested_parent: "Could belong under",
  missing_sections: "Sections are missing",
  relates_to: "Related to",
  parent: "Could belong under",
  content: "Clearer text",
  status: "Another status",
  close: "Could be closed",
  priority: "Another priority",
};

const HINTS: Readonly<Record<Suggestion["kind"], string>> = {
  exact_url_duplicate: "Same source",
  exact_content_duplicate: "Same text",
  near_duplicate: "Possible duplicate",
  suggested_relates_to: "Related task",
  suggested_parent: "Another parent",
  missing_sections: "Missing sections",
  relates_to: "Related task",
  parent: "Another parent",
  content: "Clearer text",
  status: "Another status",
  close: "Could be closed",
  priority: "Another priority",
};

const FIELD_NAMES: Readonly<Record<string, string>> = {
  title: "Title",
  description: "Description",
  acceptance_criteria: "Acceptance criteria",
  design: "Design",
  status: "Status",
  priority: "Priority",
};

const HISTORY_VERBS: Readonly<Record<string, string>> = {
  approve: "Approved",
  reject: "Rejected",
  relink: "Linked to another task",
  reparent: "Changed the parent",
};

function suggestionsOf(issue: Issue): Suggestion[] {
  const read = readCuration(issue);
  if (read.state !== "ok") return [];
  const findings = read.block.findings.map(({ kind, target, score, detail }) => ({
    key: `finding:${kind}:${target?.store ?? ""}:${target?.key ?? ""}`,
    kind,
    subject: { finding: { kind, target } },
    target,
    why: whyOf(kind, score, detail),
    payload: {},
  }));
  const proposals = read.block.proposals
    .filter((row) => row.state === "open")
    .map((row) => ({
      key: `proposal:${row.id}`,
      kind: row.kind,
      subject: { proposal: row.id },
      target: row.kind === "relates_to" || row.kind === "parent" ? row.target : null,
      why: row.rationale,
      payload: row.payload,
      assessed: row.assessed,
    }));
  return [...findings, ...proposals];
}

/** What a task's open suggestions propose, for its row in the list. */
export function curationHint(issue: Issue): string {
  const heads = suggestionsOf(issue).map(({ kind }) => HINTS[kind]);
  return [...new Set(heads)].join(", ");
}

function whyOf(kind: Suggestion["kind"], score: number | null, detail: string): string {
  if (score === null) return detail;
  if (kind === "suggested_parent") return `${score} words in common with that epic and its tasks`;
  return `${Math.round(score * 100)}% alike`;
}

function currentValue(issue: Issue, key: string): string {
  if (key === "title") return issue.title;
  if (key === "description") return issue.description ?? "";
  if (key === "acceptance_criteria") return issue.acceptanceCriteria ?? "";
  if (key === "design") return issue.design ?? "";
  if (key === "priority") return `P${issue.priority}`;
  return key === "status" ? issue.status : "";
}

function proposedValue(key: string, value: unknown): string {
  if (typeof value === "string") return value;
  return key === "priority" ? `P${value}` : JSON.stringify(value);
}

function approveLabel(suggestion: Suggestion): string {
  if (suggestion.kind === "content") return "Use this text";
  if (suggestion.kind === "status") return "Set this status";
  if (suggestion.kind === "priority") return "Set this priority";
  return suggestion.kind === "close" ? "Close it" : "Link them";
}

function rejectLabel(kind: Suggestion["kind"]): string {
  if (kind.endsWith("_duplicate")) return "Not a duplicate";
  if (kind === "missing_sections") return "Leave it so";
  if (kind === "close") return "Keep it open";
  return kind.includes("relates_to") ? "Not related" : "Keep as it is";
}

type Mode = "relink" | "reparent" | "close";

function submitLabel(mode: Mode, chosen: string): string {
  if (mode === "close") return "Close the task";
  if (mode === "relink") return "Link it";
  return chosen === "" ? "Remove the parent" : `Move to ${chosen}`;
}

type Open = { key: string; mode: Mode } | undefined;

export interface CurationCardProps {
  repo: string;
  issue: Issue;
  source: CurationSource;
  /** Where another task the card names can be opened. */
  hrefOf(issue: Issue): string | undefined;
  /** Reads the task again, after a decision or when it changed under the card. */
  reload(): Promise<void>;
  /** Called once the task is read again, with what to say of it. */
  onRead(said: string): void;
}

/** `reread` locks the card until the task is read again. */
interface Refusal {
  head: string;
  text: string;
  reread: boolean;
}

const NOT_WRITTEN = "That did not go through.";

function refusalOf(error: unknown): Refusal {
  const text = (error as Error).message;
  if (error instanceof CurationRefusal) return { head: NOT_WRITTEN, text, reread: error.stale };
  return { head: "Read this task again before you decide.", text, reread: true };
}

export function CurationCard({ repo, issue, source, hrefOf, reload, onRead }: CurationCardProps) {
  const read = useMemo(() => readCuration(issue), [issue]);
  const suggestions = useMemo(() => suggestionsOf(issue), [issue]);
  const [open, setOpen] = useState<Open>(undefined);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [reasonClass, setReasonClass] = useState("");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [refusal, setRefusal] = useState<Refusal | undefined>(undefined);
  const named = useMemo(
    () => [
      ...new Set(
        [
          issue.parent,
          ...suggestions.map((one) => one.target?.key),
          ...(read.state === "ok" ? read.block.history.map((row) => row.target?.key) : []),
        ].filter((id): id is string => id !== undefined && id !== ""),
      ),
    ],
    [issue.parent, suggestions, read],
  );
  const others = useOthers(source, repo, named);

  const close = () => {
    setOpen(undefined);
    setTo("");
    setNote("");
    setReasonClass("");
  };

  const decide = async (decision: CurationDecision) => {
    const problem = curationNoteProblem(decision.note);
    if (problem !== undefined) {
      setRefusal({ head: NOT_WRITTEN, text: problem, reread: false });
      return;
    }
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setRefusal(undefined);
    try {
      await source.decide(repo, issue.id, { ...decision, shown: curationShown(issue) });
    } catch (error) {
      setRefusal(refusalOf(error));
      setBusy(false);
      return;
    } finally {
      sending.current = false;
    }
    close();
    try {
      await reload();
      onRead(`Saved. ${HISTORY_VERBS[decision.action] ?? decision.action}.`);
    } catch (error) {
      setRefusal({
        head: "Your decision is saved.",
        text: `The task could not be read again: ${(error as Error).message}`,
        reread: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    try {
      await reload();
      close();
      setRefusal(undefined);
      onRead("");
    } catch (error) {
      setRefusal({
        head: "The task could not be read.",
        text: (error as Error).message,
        reread: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const locked = busy || refusal?.reread === true;
  const name = (id: string) => {
    const other = others[id];
    const href = other === undefined ? undefined : hrefOf(other);
    return (
      <>
        <span className="bu-id">{id}</span>{" "}
        {href === undefined ? (other?.title ?? "") : <a href={href}>{other?.title}</a>}
      </>
    );
  };

  return (
    <div className="bu-curation-card" aria-busy={busy}>
      {refusal !== undefined && (
        <div className="bu-curation-refusal" role="alert">
          <p>
            <strong>{refusal.head}</strong> {refusal.text}
          </p>
          {refusal.reread && (
            <button
              type="button"
              className="bu-button bu-curation-primary"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Show it as it is now
            </button>
          )}
        </div>
      )}
      <h4>Suggestions</h4>
      {read.state === "malformed" && (
        <p className="bu-read-error" role="alert">
          The suggestions cannot be read: {read.problem}
        </p>
      )}
      {read.state !== "malformed" && suggestions.length === 0 && (
        <p className="bu-dim">Every suggestion is decided.</p>
      )}
      {suggestions.map((suggestion) => {
        const actions = curationActions(suggestion.kind);
        const { subject, target } = suggestion;
        const mode = open?.key === suggestion.key ? open.mode : undefined;
        const from = issue.parent ?? "";
        const chosen = to.trim();
        const ready =
          mode === "close"
            ? reasonClass !== "" && note.trim() !== ""
            : mode === "relink"
              ? chosen !== ""
              : chosen !== from;
        return (
          <section
            key={suggestion.key}
            className="bu-curation-suggestion"
            tabIndex={-1}
            aria-label={`${HEADINGS[suggestion.kind]} ${target?.key ?? ""}`.trim()}
          >
            <p>
              <strong>{HEADINGS[suggestion.kind]}</strong> {target !== null && name(target.key)}
            </p>
            {Object.entries(suggestion.payload).map(([field, value]) => (
              <dl key={field} className="bu-curation-change">
                <dt>{FIELD_NAMES[field] ?? field} now</dt>
                <dd>{currentValue(issue, field) || "Empty"}</dd>
                <dt>After</dt>
                <dd>{proposedValue(field, value)}</dd>
              </dl>
            ))}
            {suggestion.why !== "" && <p className="bu-dim">{suggestion.why}</p>}
            {suggestion.assessed !== undefined && <Assessment {...suggestion.assessed} />}
            {mode === undefined ? (
              <div className="bu-curation-actions">
                {actions.includes("approve") && (
                  <button
                    type="button"
                    className="bu-button bu-curation-primary"
                    disabled={locked}
                    onClick={() => {
                      if (suggestion.kind !== "close") {
                        void decide({ action: "approve", subject, note: "" });
                        return;
                      }
                      close();
                      setOpen({ key: suggestion.key, mode: "close" });
                    }}
                  >
                    {approveLabel(suggestion)}
                  </button>
                )}
                {actions.includes("reparent") && (
                  <button
                    type="button"
                    className="bu-button bu-curation-primary"
                    disabled={locked}
                    onClick={() => {
                      close();
                      setTo(target?.key ?? "");
                      setOpen({ key: suggestion.key, mode: "reparent" });
                    }}
                  >
                    Change parent
                  </button>
                )}
                {actions.includes("relink") && (
                  <button
                    type="button"
                    className="bu-button"
                    disabled={locked}
                    onClick={() => {
                      close();
                      setOpen({ key: suggestion.key, mode: "relink" });
                    }}
                  >
                    Link another task
                  </button>
                )}
                <button
                  type="button"
                  className="bu-button"
                  disabled={locked}
                  onClick={() => void decide({ action: "reject", subject, note: "" })}
                >
                  {rejectLabel(suggestion.kind)}
                </button>
              </div>
            ) : (
              <form
                className="bu-curation-confirm"
                ref={focusFirstField}
                onSubmit={(event) => {
                  event.preventDefault();
                  const why = note.trim();
                  if (mode === "close") {
                    void decide({ action: "approve", subject, note: `${reasonClass}: ${why}` });
                  } else if (mode === "relink") {
                    void decide({ action: "relink", subject, note: why, to: chosen });
                  } else void decide({ action: "reparent", subject, note: why, from, to: chosen });
                }}
              >
                {mode === "reparent" && (
                  <dl className="bu-curation-change">
                    <dt>Parent now</dt>
                    <dd>{from === "" ? "None" : name(from)}</dd>
                    <dt>After</dt>
                    <dd>{chosen === "" ? "None" : name(chosen)}</dd>
                  </dl>
                )}
                {mode === "close" ? (
                  <label>
                    <span>Close as</span>
                    <select
                      value={reasonClass}
                      onChange={(event) => setReasonClass(event.target.value)}
                    >
                      <option value="">Choose one</option>
                      {DEFAULT_CLOSE_REASON_CLASSES.map((one) => (
                        <option key={one}>{one}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    <span>{mode === "reparent" ? "New parent" : "Task to link"}</span>
                    <input value={to} onChange={(event) => setTo(event.target.value)} />
                  </label>
                )}
                <label>
                  <span>
                    {mode === "close"
                      ? "Reason to close it (kept in the history)"
                      : "Why (optional, kept in the history)"}
                  </span>
                  <input value={note} onChange={(event) => setNote(event.target.value)} />
                </label>
                <div className="bu-curation-actions">
                  <button
                    type="submit"
                    className="bu-button bu-curation-primary"
                    disabled={locked || !ready}
                  >
                    {submitLabel(mode, chosen)}
                  </button>
                  <button
                    type="button"
                    className="bu-button"
                    disabled={busy}
                    onClick={(event) => {
                      event.currentTarget.closest("section")?.focus();
                      close();
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        );
      })}
      {read.state === "ok" && read.block.history.length > 0 && (
        <CurationHistory rows={read.block.history} name={name} />
      )}
    </div>
  );
}

/** Why another tool made the suggestion, and whether the task is still the one it read. */
function Assessment({ changed, reasons, sources }: CurationAssessment) {
  return (
    <>
      {changed && (
        <p className="bu-curation-changed">This task changed after the suggestion was made.</p>
      )}
      {reasons.length + sources.length > 0 && (
        <details>
          <summary>Reasons and sources</summary>
          <ul>
            {[...new Set([...reasons, ...sources])].map((text) => (
              <li key={text}>
                {text.startsWith("https://") ? (
                  <a href={text} target="_blank" rel="noreferrer">
                    {text}
                  </a>
                ) : (
                  text
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const focusFirstField = (form: HTMLFormElement | null) =>
  form?.querySelector<HTMLElement>("select, input")?.focus();

/** What was done, naming the suggestion when it was approved or rejected as it stood. */
function historyVerb({ action, finding_kind }: CurationHistoryRow): string {
  const verb = HISTORY_VERBS[action] ?? action;
  if (finding_kind === null || (action !== "approve" && action !== "reject")) return verb;
  return `${verb}: ${HEADINGS[finding_kind].toLowerCase()}`;
}

/** `at` in the reader's own time zone, or as it is written when it is no date. */
function timeOf(at: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return at;
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function CurationHistory({
  rows,
  name,
}: {
  rows: CurationHistoryRow[];
  name(id: string): ReactNode;
}) {
  return (
    <>
      <h4>History</h4>
      <ul className="bu-curation-history">
        {[...rows].reverse().map((row) => (
          <li key={`${row.at}:${row.action}:${row.proposal_id ?? row.finding_kind ?? ""}`}>
            <time dateTime={row.at} className="bu-dim">
              {timeOf(row.at)}
            </time>{" "}
            {historyVerb(row)}
            {row.target !== null && <> {name(row.target.key)}</>}
            {row.rationale !== "" && `. ${row.rationale}`}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The other tasks a card names; one that cannot be read keeps its id alone. */
function useOthers(source: CurationSource, repo: string, ids: string[]): Record<string, Issue> {
  const [others, setOthers] = useState<Record<string, Issue>>({});
  useEffect(() => {
    let current = true;
    for (const id of ids) {
      source.read(repo, id).then(
        (issue) => {
          if (current) setOthers((known) => ({ ...known, [id]: issue }));
        },
        () => undefined,
      );
    }
    return () => {
      current = false;
    };
  }, [source, repo, ids]);
  return others;
}
