import { useLayoutEffect, useRef, useState } from "react";
import type { QueueRowView } from "./QueueView.tsx";

/** A comment line that opens with a tag such as `[owner-released ...]`, written by a tool. */
const TAGGED_LINE = /^\[[a-z]+(?:-[a-z]+)+[\s\]]/;
const JSON_FENCE = /```(?:json[\s\S]*?|\s*\n\s*[{[][\s\S]*?)(?:```|$)/g;
const JSON_START = /^(?:\{\s*(?:"|$)|\[\s*(?:\{|"|$))/;

/** The line that closes the JSON block opened on line `from`, or the last line if none does. */
function jsonEnd(lines: readonly string[], from: number): number {
  for (let to = from; to < lines.length; to += 1) {
    if (!/[}\]]$/.test(lines[to] ?? "")) continue;
    try {
      JSON.parse(lines.slice(from, to + 1).join("\n"));
      return to;
    } catch {}
  }
  return lines.length - 1;
}

const trimmed = (text: string) => text.split("\n").map((line) => line.trim());

/** What a person wrote in a block note: the note without its machine records. */
export function readableReason(note: string): string {
  const lines = trimmed(note.replace(JSON_FENCE, ""));
  const kept: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (TAGGED_LINE.test(line)) continue;
    if (JSON_START.test(line)) index = jsonEnd(lines, index);
    else kept.push(line);
  }
  return kept.join("\n").trim();
}

function reasonOf(row: QueueRowView): { text: string; record?: string } {
  if (row.blockers.length > 0) {
    const names = row.blockers.map((blocker) =>
      blocker.title === undefined ? blocker.id : `${blocker.id} ${blocker.title}`,
    );
    return { text: `Blocked by ${names.join(", ")}` };
  }
  const note = row.blockNote;
  if (note === undefined) return { text: "Blocked by no recorded reason" };
  const readable = readableReason(note);
  const whole = trimmed(note).join("\n").trim();
  return {
    text: readable === "" ? "Blocked, no reason given" : `Blocked by ${readable}`,
    ...(readable === whole ? {} : { record: note }),
  };
}

/** A row's block reason on two lines, opened on request, with any machine record kept behind it. */
export function BlockReason({ row }: { row: QueueRowView }) {
  const line = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const { text, record } = reasonOf(row);

  useLayoutEffect(() => {
    const element = line.current;
    if (element === null || open || typeof ResizeObserver === "undefined") return;
    const measure = () => setClipped(element.scrollHeight > element.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [open]);

  return (
    <>
      <p ref={line} className="bu-blocker" data-open={open || undefined}>
        {text}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          className="bu-button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? "Show less" : "Show full reason"}
        </button>
      )}
      {record !== undefined && (
        <details className="bu-block-record">
          <summary>Full record</summary>
          <pre>{record}</pre>
        </details>
      )}
    </>
  );
}
