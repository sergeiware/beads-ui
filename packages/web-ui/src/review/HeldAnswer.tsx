import { type ItemOptions, type OptionChoice, optionCardMode } from "@beads-ui/core";
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { usePolledStatus } from "../composer/PromptComposer.tsx";
import { describeRefusal, findSecrets } from "../composer/secrets.ts";
import { Markdown } from "../detail/Markdown.tsx";
import { OptionCard } from "./OptionCard.tsx";
import type { AnswerInput, AnswerProgress, AnswerWorkflow, BodyRead } from "./types.ts";

/** How long a one-key answer can be taken back before it is written. */
export const UNDO_MS = 5_000;

export interface HeldAnswerProps {
  /** The item's options as the command printed them; undefined when it printed none for it. */
  options: ItemOptions | undefined;
  /** Why no options could be read at all: the command failed, or its output did not parse. */
  optionsProblem?: string;
  body: BodyRead;
  answer(input: AnswerInput): Promise<AnswerWorkflow>;
  readProgress(): Promise<AnswerProgress>;
  pollMs?: number;
  showBody?: boolean;
  /** Focuses the first card when the item is shown. */
  autoFocus?: boolean;
}

interface Pending {
  choices: { decision: string; key: string; label: string }[];
}

function fallbackLine(options: ItemOptions | undefined, problem: string | undefined): string {
  if (problem !== undefined) return `No option cards: ${problem}. Type an answer below.`;
  if (options?.error !== undefined) {
    return `No option cards: ${options.error.field} ${options.error.problem}. Type an answer below.`;
  }
  return "No option cards: the options command printed no options for this item. Type an answer below.";
}

export function HeldBody({ body }: { body: BodyRead }) {
  if (body.state === "loading") {
    return (
      <p className="bu-dim" aria-busy="true">
        Reading the item...
      </p>
    );
  }
  if (body.state === "error") {
    return (
      <p className="bu-read-error" role="alert">
        <strong>{body.source}</strong> failed: {body.message}
      </p>
    );
  }
  return (
    <div data-testid="held-body">
      <Markdown text={body.text} className="bu-held-body" />
    </div>
  );
}

const settled = (status: AnswerProgress) => status.store_published || Boolean(status.failed);

function WorkflowProgress({
  workflow,
  read,
  pollMs = 2_000,
}: {
  workflow: AnswerWorkflow;
  read: HeldAnswerProps["readProgress"];
  pollMs?: number;
}) {
  const { status: progress, error } = usePolledStatus(workflow.workflowId, read, settled, pollMs);

  return (
    <div className="bu-dim" role="status">
      {progress?.failed ? (
        <p className="bu-read-error" role="alert">
          Answer failed to save{progress.failure ? `: ${progress.failure}` : ""}
        </p>
      ) : (
        <p>{progress?.saved ? "Answer saved" : "Answer workflow started"}</p>
      )}
      <p>Recipient: {progress?.sent_to_session || workflow.recipient || "Fallback session"}</p>
      {progress !== undefined && (
        <>
          <p>Delivery: {progress.delivery.replaceAll("_", " ")}</p>
          <p>Task status: {progress.task_status.replaceAll("_", " ")}</p>
          <p>Store: {progress.store_published ? "published" : "publication pending"}</p>
        </>
      )}
      {error !== undefined && <p>Workflow status is unavailable. Checking again…</p>}
    </div>
  );
}

export function HeldAnswer({
  options,
  optionsProblem,
  body,
  answer,
  readProgress,
  pollMs,
  autoFocus = true,
  showBody = true,
}: HeldAnswerProps) {
  const mode = optionsProblem === undefined ? optionCardMode(options) : "markdown";
  const cards = mode === "cards" ? (options?.cards ?? []) : [];
  const [chosen, setChosen] = useState<Record<string, OptionChoice>>({});
  const [pending, setPending] = useState<Pending | undefined>(undefined);
  const [sent, setSent] = useState<AnswerWorkflow | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const [typed, setTyped] = useState("");
  const [editorMode, setEditorMode] = useState<"text" | "question">();
  const question = editorMode === "question";
  const [retry, setRetry] = useState<AnswerInput>();
  const [advance, setAdvance] = useState(true);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [writing, setWriting] = useState(false);
  const locked = pending !== undefined || writing || sent !== undefined;
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(answer);
  const editor = useRef<HTMLTextAreaElement>(null);
  latest.current = answer;

  const write = async (input: AnswerInput) => {
    if (inFlight.current || sent !== undefined) return;
    inFlight.current = true;
    setWriting(true);
    setError(undefined);
    setRetry(undefined);
    try {
      setSent(await latest.current(input));
    } catch (failure) {
      setError((failure as Error).message);
      setRetry(input);
    } finally {
      inFlight.current = false;
      setWriting(false);
    }
  };

  const cancel = useCallback(() => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
    setPending(undefined);
    setChosen({});
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (editorMode !== undefined) editor.current?.focus();
  }, [editorMode]);
  useEffect(() => {
    if (pending === undefined) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, cancel]);

  const choicesOf = (selections: Record<string, OptionChoice>) =>
    cards.flatMap(({ id }) => {
      const option = selections[id];
      if (option === undefined) return [];
      const note = feedback[JSON.stringify([id, option.key])]?.trim();
      return [
        { decision: id, key: option.key, label: option.label, ...(note ? { feedback: note } : {}) },
      ];
    });

  const choose = (decision: string, option: OptionChoice, quick = false) => {
    if (locked) return;
    setAdvance(quick);
    setRetry(undefined);
    setError(undefined);
    const next = { ...chosen, [decision]: option };
    setChosen(next);
    const choices = choicesOf(next);
    if (!quick || choices.length !== cards.length || choices.some((choice) => choice.feedback))
      return;
    setPending({ choices });
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setPending(undefined);
      void write({ choices: choices.map(({ decision: id, key }) => ({ decision: id, key })) });
    }, UNDO_MS);
  };

  const sendChoices = () => {
    const choices = choicesOf(chosen);
    const [finding] = findSecrets(choices.map((choice) => choice.feedback ?? "").join("\n"));
    if (finding !== undefined) {
      setError(describeRefusal(finding));
      return;
    }
    void write({ choices: choices.map(({ label: _, ...choice }) => choice) });
  };

  const sendTyped = () => {
    if (!typed.trim()) return;
    const [finding] = findSecrets(typed);
    if (finding !== undefined) {
      setError(describeRefusal(finding));
      return;
    }
    void write(question ? { question: typed } : { text: typed });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && pending !== undefined) {
      event.preventDefault();
      cancel();
    }
  };

  const edit = (mode: "text" | "question" | undefined) => {
    if (editorMode !== mode) setTyped("");
    setEditorMode(mode);
    setError(undefined);
    setRetry(undefined);
  };

  const ask = !question && sent === undefined && (
    <button type="button" className="bu-button" disabled={writing} onClick={() => edit("question")}>
      Ask a question
    </button>
  );

  const nextCard = cards.find((card) => chosen[card.id] === undefined);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape inside the answer cancels its undo window.
    <div className="bu-held-answer" onKeyDown={onKeyDown}>
      {mode === "cards" && editorMode === undefined ? (
        <>
          {cards.map((card) => {
            const option = chosen[card.id];
            const key = JSON.stringify([card.id, option?.key]);
            return (
              <div key={card.id}>
                <OptionCard
                  card={card}
                  chosen={option?.key}
                  autoFocus={autoFocus && advance && card === nextCard}
                  disabled={locked}
                  onChoose={(choice, quick) => choose(card.id, choice, quick)}
                />
                {option !== undefined && pending === undefined && sent === undefined && (
                  <label className="bu-field bu-review-feedback">
                    <span>Feedback for {card.id} (optional)</span>
                    <textarea
                      className="bu-textarea"
                      rows={2}
                      disabled={writing}
                      value={feedback[key] ?? ""}
                      onChange={(event) => setFeedback({ ...feedback, [key]: event.target.value })}
                    />
                  </label>
                )}
              </div>
            );
          })}
          {pending === undefined && sent === undefined && (
            <>
              <p className="bu-dim bu-review-feedback-hint">
                Use Space to select and add feedback. Enter sends a quick answer.
              </p>
              <div className="bu-review-answer-actions">
                <button
                  type="button"
                  className="bu-button"
                  disabled={writing || choicesOf(chosen).length !== cards.length}
                  onClick={sendChoices}
                >
                  Send choices
                </button>
                <button
                  type="button"
                  className="bu-button"
                  disabled={writing}
                  onClick={() => edit("text")}
                >
                  Write an answer
                </button>
                {ask}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="bu-typed-answer">
          {mode !== "cards" && !question && (
            <p className="bu-dim">{fallbackLine(options, optionsProblem)}</p>
          )}
          <label className="bu-field">
            <span>{question ? "Your question" : "Your answer"}</span>
            <textarea
              className="bu-textarea"
              ref={editor}
              value={typed}
              disabled={writing || sent !== undefined}
              rows={4}
              onChange={(event) => {
                setTyped(event.target.value);
                setError(undefined);
                setRetry(undefined);
              }}
            />
          </label>
          <button
            type="button"
            className="bu-button"
            disabled={writing || sent !== undefined || typed.trim() === ""}
            onClick={sendTyped}
          >
            {question ? "Send question" : "Send answer"}
          </button>
          {ask}
          {editorMode !== undefined && sent === undefined && (
            <button
              type="button"
              className="bu-button"
              disabled={writing}
              onClick={() => edit(undefined)}
            >
              {mode === "cards" ? "Back to options" : "Back to answer"}
            </button>
          )}
        </div>
      )}
      {pending !== undefined && (
        <div className="bu-undo" role="status">
          <span>
            Answering{" "}
            {pending.choices
              .map((choice) => `${choice.decision} (${choice.key}) ${choice.label}`)
              .join("; ")}{" "}
            in {UNDO_MS / 1000} seconds.
          </span>{" "}
          <button type="button" className="bu-button" onClick={cancel}>
            Undo <kbd>Esc</kbd>
          </button>
        </div>
      )}
      {sent !== undefined && (
        <WorkflowProgress
          workflow={sent}
          read={readProgress}
          {...(pollMs === undefined ? {} : { pollMs })}
        />
      )}
      {error !== undefined && (
        <p className="bu-read-error" role="alert">
          The answer could not be started: {error}
        </p>
      )}
      {retry !== undefined && (
        <button
          type="button"
          className="bu-button"
          disabled={writing}
          onClick={() => void write(retry)}
        >
          Retry answer
        </button>
      )}
      {showBody && <HeldBody body={body} />}
    </div>
  );
}
