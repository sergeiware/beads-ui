import type { CurationDecision, Issue } from "@beads-ui/core";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CurationCard, curationHints } from "./CurationCard.tsx";
import type { CurationRow, CurationSource } from "./types.ts";

const PAGE_SIZE = 15;

/** A store can be named by its folder; the last part says enough to a person. */
const shortNames = (text: string) => text.replace(/(^|\s)(?:\/[^\s/]+)+\/([^\s/:]+)/g, "$1$2");

const keyOf = (row: CurationRow) => `${row.repo}:${row.issue.id}`;

export interface CurationReviewProps {
  source: CurationSource;
  issueHref?(row: CurationRow): string | undefined;
}

/**
 * The tasks a curation pass flagged, and a card to decide each one. It brings its own reads and
 * writes through `source`, so any page can show it alone.
 */
export function CurationReview({ source, issueHref }: CurationReviewProps) {
  const [rows, setRows] = useState<CurationRow[] | undefined>(undefined);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState<CurationRow | undefined>(undefined);
  const [detail, setDetail] = useState<Issue | undefined>(undefined);
  const [detailError, setDetailError] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState("");
  const [said, setSaid] = useState("");
  const [missed, setMissed] = useState<string[]>([]);
  const visit = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const wanted = useRef("");
  const title = useId();

  const load = useCallback(async () => {
    try {
      const read = await source.list();
      setRows(read.rows);
      setProblems(read.problems);
      setError(undefined);
    } catch (failure) {
      setError((failure as Error).message);
    }
  }, [source]);

  useEffect(() => {
    void load();
  }, [load]);

  const readDetail = useCallback(
    async (row: CurationRow) => {
      const issue = await source.read(row.repo, row.issue.id);
      if (wanted.current === keyOf(row)) {
        setDetail(issue);
        setDetailError(undefined);
      }
    },
    [source],
  );

  /** The card's own source: a decision that fails after its card was left is told above the list. */
  const watched = useMemo<CurationSource>(
    () => ({
      list: () => source.list(),
      read: (repo, id) => source.read(repo, id),
      decide: async (
        repo: string,
        id: string,
        decision: CurationDecision & { shown: Record<string, string> },
      ) => {
        const sentFrom = visit.current;
        setSaid("");
        try {
          await source.decide(repo, id, decision);
        } catch (failure) {
          if (visit.current !== sentFrom) {
            const text = `The decision on ${id} needs another look: ${(failure as Error).message}`;
            setMissed((known) => [...known, text]);
          }
          throw failure;
        }
      },
    }),
    [source],
  );

  const select = (row: CurationRow, button: HTMLButtonElement) => {
    opener.current = button;
    if (wanted.current === keyOf(row) && detail !== undefined) {
      heading.current?.focus();
      return;
    }
    visit.current += 1;
    wanted.current = keyOf(row);
    setSaid("");
    setSelected(row);
    setDetail(undefined);
    setDetailError(undefined);
    readDetail(row).catch((failure: Error) => {
      if (wanted.current === keyOf(row)) setDetailError(failure.message);
    });
    requestAnimationFrame(() => heading.current?.focus());
  };

  const kinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { issue } of rows ?? []) {
      for (const hint of curationHints(issue)) counts.set(hint, (counts.get(hint) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [rows]);
  const chosen = kinds.some(([hint]) => hint === kind) ? kind : "";
  const list = (rows ?? []).filter(
    ({ issue }) => chosen === "" || curationHints(issue).includes(chosen),
  );
  const pages = Math.ceil(list.length / PAGE_SIZE);
  const at = Math.min(page, Math.max(0, pages - 1));
  const href = selected === undefined ? undefined : issueHref?.(selected);

  return (
    <section className="bu-curation-section" aria-labelledby={title}>
      <h2 id={title} ref={listHeading} tabIndex={-1}>
        Curation suggestions{rows === undefined ? "" : ` (${rows.length})`}
      </h2>
      <p className="bu-curation-said" role="status">
        {said}
      </p>
      {missed.length > 0 && (
        <p className="bu-read-error" role="alert">
          {missed.join(" ")}{" "}
          <button
            type="button"
            className="bu-button"
            onClick={() => {
              setMissed([]);
              listHeading.current?.focus();
            }}
          >
            Dismiss
          </button>
        </p>
      )}
      {error !== undefined && (
        <p className="bu-read-error" role="alert">
          The suggestions could not be read: {error}{" "}
          <button
            type="button"
            className="bu-button bu-curation-primary"
            onClick={() => void load().then(() => listHeading.current?.focus())}
          >
            Try again
          </button>
        </p>
      )}
      {problems.map((problem) => (
        <p key={problem} className="bu-read-error" role="alert">
          {shortNames(problem)}
        </p>
      ))}
      {(rows !== undefined || error === undefined) && (
        <div className="bu-curation" data-showing={selected === undefined ? "list" : "detail"}>
          <section className="bu-curation-list" aria-label="Tasks to tidy up">
            {rows === undefined && error === undefined && (
              <p className="bu-dim" role="status">
                Reading the suggestions…
              </p>
            )}
            {rows?.length === 0 && (
              <p className="bu-dim" role="status">
                Nothing to tidy up.
              </p>
            )}
            {kinds.length > 1 && (
              <label className="bu-curation-kind">
                Kind of suggestion
                <select
                  value={chosen}
                  onChange={(event) => {
                    setKind(event.currentTarget.value);
                    setPage(0);
                  }}
                >
                  <option value="">All kinds ({rows?.length})</option>
                  {kinds.map(([hint, count]) => (
                    <option key={hint} value={hint}>
                      {hint} ({count})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <ul className="bu-curation-rows">
              {list.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE).map((row) => (
                <li key={keyOf(row)}>
                  <button
                    type="button"
                    className="bu-curation-open"
                    aria-current={
                      selected !== undefined && keyOf(row) === keyOf(selected) ? "true" : undefined
                    }
                    onClick={(event) => select(row, event.currentTarget)}
                  >
                    <span className="bu-id">P{row.issue.priority}</span> {row.issue.title}{" "}
                    <span className="bu-id">{row.issue.displayId ?? row.issue.id}</span>
                    <span className="bu-curation-hint">{curationHints(row.issue).join(", ")}</span>
                  </button>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <div className="bu-curation-actions">
                <button
                  type="button"
                  className="bu-button"
                  disabled={at === 0}
                  onClick={() => setPage(at - 1)}
                >
                  Previous page
                </button>
                <span aria-live="polite">
                  Page {at + 1} of {pages}
                </span>
                <button
                  type="button"
                  className="bu-button"
                  disabled={at + 1 === pages}
                  onClick={() => setPage(at + 1)}
                >
                  Next page
                </button>
              </div>
            )}
          </section>
          {(selected !== undefined || list.length > 0) && (
            <section className="bu-curation-detail" aria-label="Task to decide">
              {selected === undefined ? (
                <p className="bu-dim">Pick a task to see its suggestions.</p>
              ) : (
                <>
                  <button
                    type="button"
                    className="bu-button bu-curation-back"
                    onClick={() => {
                      wanted.current = "";
                      visit.current += 1;
                      setSelected(undefined);
                      requestAnimationFrame(() => {
                        const back = opener.current?.isConnected ? opener : listHeading;
                        back.current?.focus();
                      });
                    }}
                  >
                    Back to the list
                  </button>
                  <h3 ref={heading} tabIndex={-1}>
                    {(detail ?? selected.issue).title}
                  </h3>
                  <p className="bu-dim bu-curation-where">
                    {selected.issue.displayId ?? selected.issue.id}, {shortNames(selected.repo)}
                    {href !== undefined && (
                      <>
                        {" "}
                        <a href={href}>Open the task</a>
                      </>
                    )}
                  </p>
                  {detailError !== undefined && (
                    <p className="bu-read-error" role="alert">
                      The task could not be read: {detailError}
                    </p>
                  )}
                  {detail === undefined && detailError === undefined && (
                    <p className="bu-dim" role="status">
                      Reading the task…
                    </p>
                  )}
                  {detail !== undefined && (
                    <CurationCard
                      key={keyOf(selected)}
                      repo={selected.repo}
                      issue={detail}
                      source={watched}
                      hrefOf={(issue) => issueHref?.({ repo: selected.repo, issue })}
                      reload={async () => {
                        await readDetail(selected);
                        await load();
                      }}
                      onRead={(what) => {
                        if (wanted.current !== keyOf(selected)) return;
                        setSaid(what);
                        heading.current?.focus();
                      }}
                    />
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}
    </section>
  );
}
