import {
  CURATION_KEY,
  CURATION_LABEL,
  type CurationDecision,
  type CurationSubject,
  type CurationSuggestion,
  type CurationWrite,
  closeReasonHelp,
  curationChanges,
  curationShown,
  decideCuration,
  type Issue,
  validCloseReason,
  withSuggestions,
} from "@beads-ui/core";
import { readSuggestions } from "./curation-suggestions.ts";
import type { OpenStore } from "./registry.ts";
import {
  type ApiContext,
  type ApiReply,
  type ApiRequest,
  bdFailure,
  failure,
  guardedWrite,
  invalid,
  isObject,
  isReply,
  isStore,
  storeOf,
  text,
} from "./routes.ts";

const BODY_SHAPE =
  "a curation decision needs `shown`, the fields the card drew, `action` (approve, reject, relink or reparent) and `subject`, one proposal or finding";

function subjectOf(value: unknown): CurationSubject | undefined {
  if (!isObject(value)) return undefined;
  const proposal = text(value, "proposal");
  if (proposal !== undefined) return { proposal };
  const { finding } = value;
  const kind = text(finding, "kind");
  if (!isObject(finding) || kind === undefined) return undefined;
  const named = kind as Extract<CurationSubject, { finding: unknown }>["finding"]["kind"];
  if (finding.target === null) return { finding: { kind: named, target: null } };
  const store = text(finding.target, "store");
  const key = text(finding.target, "key");
  if (store === undefined || key === undefined) return undefined;
  return { finding: { kind: named, target: { store, key } } };
}

function decisionOf(body: unknown): CurationDecision | string {
  if (!isObject(body)) return BODY_SHAPE;
  const subject = subjectOf(body.subject);
  if (subject === undefined) return BODY_SHAPE;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const { action, from, to } = body;
  if (action === "approve" || action === "reject") return { action, subject, note };
  if (action === "relink") {
    return typeof to === "string" && to.trim() !== ""
      ? { action, subject, note, to: to.trim() }
      : "a relink needs `to`, the task to link instead";
  }
  if (action === "reparent") {
    return typeof from === "string" && typeof to === "string"
      ? { action, subject, note, from, to: to.trim() }
      : "a reparent needs `from` and `to`, the parent before and after, each empty for none";
  }
  return BODY_SHAPE;
}

const changedReply = (id: string, changed: readonly string[]): ApiReply => {
  const reply = failure({
    kind: "stale",
    source: "bd show",
    message: `${id} changed since this card was read: ${changed.join(", ")}. Nothing was written.`,
  });
  return { status: reply.status, body: { ...(reply.body as object), changed } };
};

/** Puts back the block and label `before` had, after the link or close of a decision was refused. */
async function takeBack(store: OpenStore, before: Issue, write: CurationWrite): Promise<boolean> {
  const read = await store.bd.show(before.id);
  if (read.kind !== "ok" || read.value.revision === undefined) return false;
  const wrote = { ...before, metadata: { [CURATION_KEY]: write.block } };
  if (curationShown(read.value).curation !== curationShown(wrote).curation) return false;
  const undone = await store.bd.update(
    before.id,
    {
      metadata: { [CURATION_KEY]: before.metadata[CURATION_KEY] ?? null },
      addLabels: before.labels.includes(CURATION_LABEL) ? [CURATION_LABEL] : [],
    },
    { ifRevision: read.value.revision },
  );
  return undone.kind === "ok";
}

/**
 * One decision on a curation card. The task is read again and compared with what the card drew: a
 * field that differs is named and nothing is written. The write then holds the revision of that
 * read, so a change made in between refuses it too. A link or a close is a second bd call, since an
 * update does neither; when it fails the decision is taken back, and the reply says if it was not.
 */
export async function curationRoute(request: ApiRequest, context: ApiContext): Promise<ApiReply> {
  const id = request.params.id ?? "";
  const shown = isObject(request.body) ? request.body.shown : undefined;
  if (!isObject(shown)) return invalid(BODY_SHAPE);
  const decision = decisionOf(request.body);
  if (typeof decision === "string") return invalid(decision);
  const store = await storeOf(request, context);
  if (!isStore(store)) return store;
  try {
    const { suggestions } = await readSuggestions(context, store.repository);
    const { closeReasonClasses } = await context.config();
    return await decide(
      store,
      id,
      shown,
      decision,
      { suggestions, closeReasonClasses },
      context.now(),
    );
  } catch (error) {
    if (error instanceof RangeError) return invalid(error.message);
    throw error;
  }
}

/** One task as a curation card shows it: with the suggestions that are only in a file yet. */
export async function curationIssueRoute(
  request: ApiRequest,
  context: ApiContext,
): Promise<ApiReply> {
  const store = await storeOf(request, context);
  if (!isStore(store)) return store;
  const [read, { suggestions }] = await Promise.all([
    store.bd.show(request.params.id ?? ""),
    readSuggestions(context, store.repository),
  ]);
  if (read.kind !== "ok") return bdFailure("bd show", read);
  return { status: 200, body: { issue: withSuggestions(read.value, suggestions) } };
}

async function decide(
  store: OpenStore,
  id: string,
  shown: Record<string, unknown>,
  decision: CurationDecision,
  {
    suggestions,
    closeReasonClasses,
  }: { suggestions: readonly CurationSuggestion[]; closeReasonClasses: readonly string[] },
  at: string,
): Promise<ApiReply> {
  const read = await store.bd.show(id);
  if (read.kind !== "ok") return bdFailure("bd show", read);
  const stored = read.value;
  const issue = withSuggestions(stored, suggestions);
  const { revision } = issue;
  const changed = curationChanges(shown, issue);
  if (changed.length > 0) return changedReply(id, changed);
  if (revision === undefined) {
    return failure({
      kind: "failed",
      source: "bd show",
      message: `bd show did not return a revision for ${id}, so nothing was written`,
    });
  }
  const decided = decideCuration(issue, decision, at);
  if (!decided.ok) return failure({ ...decided.error, source: "curation" });
  const { block, fields, link, close, settled } = decided.value;
  if (close !== undefined && !validCloseReason(close, closeReasonClasses)) {
    return invalid(closeReasonHelp(closeReasonClasses));
  }
  const other = link ?? fields.parent;
  if (other !== undefined && other !== "") {
    const target = await store.bd.show(other);
    if (target.kind !== "ok") return bdFailure("bd show", target);
  }
  const written = await guardedWrite(() =>
    store.bd.update(
      id,
      {
        ...fields,
        metadata: { [CURATION_KEY]: block },
        removeLabels: settled && issue.labels.includes(CURATION_LABEL) ? [CURATION_LABEL] : [],
      },
      { ifRevision: revision },
    ),
  );
  if (isReply(written)) return written;
  if (written.kind === "stale") {
    const now = await store.bd.show(id);
    const since =
      now.kind === "ok" ? curationChanges(shown, withSuggestions(now.value, suggestions)) : [];
    return since.length > 0 ? changedReply(id, since) : bdFailure("bd update", written);
  }
  if (written.kind !== "ok") return bdFailure("bd update", written);
  const second =
    link !== undefined
      ? {
          name: "bd dep add",
          run: store.bd.relate(id, link),
          open: `the link to ${link} is missing`,
        }
      : close !== undefined
        ? { name: "bd close", run: store.bd.close(id, close), open: "the task is not closed" }
        : undefined;
  if (second !== undefined) {
    const done = await second.run;
    if (done.kind !== "ok") {
      const undone = await takeBack(store, stored, decided.value);
      const reply = bdFailure(second.name, done);
      const { error } = reply.body as { error: { message: string } };
      const after = undone
        ? "The decision was taken back"
        : `The decision is recorded on ${id}, but ${second.open}`;
      return { ...reply, body: { error: { ...error, message: `${error.message}. ${after}` } } };
    }
  }
  return { status: 200, body: { id, action: decision.action, settled } };
}
