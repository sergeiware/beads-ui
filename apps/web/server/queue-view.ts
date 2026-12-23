import { setTimeout as delay } from "node:timers/promises";
import {
  type Issue,
  orderByPriorityRank,
  type ReviewQueueEntry,
  readRank,
  type Status,
  taskEntry,
} from "@beads-ui/core";
import { filterAllowed } from "./allowlist.ts";
import { requestScope } from "./bd-queue.ts";
import { CONCURRENT_STORES, inTurn } from "./concurrency.ts";
import { QueueClient } from "./queue.ts";
import type { OpenStore } from "./registry.ts";
import {
  type ApiContext,
  type ApiError,
  type ApiReply,
  type ApiRequest,
  bdFailure,
  readStoreBoard,
} from "./routes.ts";
import { queueRepo } from "./views.ts";

/** The open queue states, in the order the Work Queue page groups them. */
export const QUEUE_STATE_ORDER = [
  "review",
  "blocked",
  "active",
  "assigned",
  "queued",
  "ready",
  "backlog",
] as const;
/** How many blocked tasks' comments are read at once for their block reason. */
const COMMENT_CONCURRENCY = 4;
const NOTE_BUDGET_MS = 2_000;
const NOTE_TTL_MS = 300_000;
const NOTE_PENDING = "its block reason is still being read";

interface BlockNote {
  stamp: string;
  at: number;
  text?: string | undefined;
}

const notes = new Map<string, BlockNote>();
const reading = new Map<string, Promise<void>>();

export type QueueOrder =
  | { kind: "queue"; label: string }
  | { kind: "priority-rank-age"; label: string }
  | { kind: "priority"; label: string; error: { source: string; message: string } };

export const QUEUE_ORDER_LABEL =
  "the work queue's order: review, blocked, active, assigned, queued, ready and backlog, each by priority then age, then every other open task by priority, rank and age";
export const LOCAL_ORDER_LABEL = "priority, then rank, then age";

export interface QueueRow {
  /** `<repository>:<id>`, unique across stores. */
  key: string;
  id: string;
  displayId: string;
  repository: string;
  title: string;
  type: string;
  status: string;
  priority: number;
  assignee?: string;
  /** The queue state the work queue holds the task in, where the queue was read. */
  queueState?: string;
  blocked: boolean;
  /** The open issues blocking it, by `blocks` dependency. */
  blockers: { id: string; title?: string }[];
  /** For a task in the blocked status with no open blocker: its newest comment, the block reason. */
  blockNote?: string;
  /** The Review queue's filter fields, read by matchesQueueFilters on the page. */
  entry: Omit<ReviewQueueEntry, "issue" | "item">;
}

const doneOf = (statuses: readonly Status[]): Set<string> => {
  const done = new Set(statuses.filter((s) => s.category === "done").map((s) => s.name));
  if (done.size === 0) done.add("closed");
  return done;
};

type StoreRead =
  | { repository: string; ok: true; issues: Issue[]; done: Set<string> }
  | { repository: string; ok: false; error: ApiError };

const errorOf = (reply: ApiReply): ApiError => (reply.body as { error: ApiError }).error;

async function readStore(store: OpenStore): Promise<StoreRead> {
  const board = await readStoreBoard(store);
  if (!board.ok) {
    return { repository: board.repository, ok: false, error: errorOf(board.reply) };
  }
  return {
    repository: board.repository,
    ok: true,
    issues: board.issues,
    done: doneOf(board.statuses),
  };
}

/** The open issues blocking `issue`: its `blocks` dependencies that are in this read and not done. */
function openBlockers(issue: Issue, byId: ReadonlyMap<string, Issue>, done: ReadonlySet<string>) {
  return issue.dependencies
    .filter((dependency) => dependency.type === "blocks")
    .flatMap((dependency) => {
      const blocker = byId.get(dependency.id);
      if (blocker === undefined || done.has(blocker.status)) return [];
      return [{ id: blocker.displayId ?? blocker.id, title: blocker.title }];
    });
}

interface NoteRow {
  row: QueueRow;
  issue: Issue;
  store: OpenStore;
}

/**
 * Puts each row's block reason on it. A store can hold more blocked tasks than one reply can wait
 * for, so the reply waits NOTE_BUDGET_MS and the rest are read on after it, for a later request.
 */
async function addBlockNotes(rows: readonly NoteRow[]): Promise<void> {
  const jobs: (() => Promise<void>)[] = [];
  const waits: Promise<void>[] = [];
  const keyOf = ({ row, store }: NoteRow) => `${store.path}\0${row.id}`;
  for (const wanted of rows) {
    const key = keyOf(wanted);
    const stamp = String(wanted.issue.updatedAt);
    const kept = notes.get(key);
    if (kept !== undefined && kept.stamp === stamp && Date.now() - kept.at < NOTE_TTL_MS) continue;
    let pending = reading.get(key);
    if (pending === undefined) {
      let resolve = () => {};
      pending = new Promise<void>((done) => {
        resolve = done;
      });
      reading.set(key, pending);
      jobs.push(async () => {
        try {
          const comments = await wanted.store.bd.comments(wanted.row.id);
          if (comments.kind === "ok") {
            notes.set(key, { stamp, at: Date.now(), text: comments.value.at(-1)?.text });
          } else {
            const why = errorOf(bdFailure("bd comments", comments)).message;
            notes.set(key, { stamp, at: 0, text: `its block reason could not be read: ${why}` });
          }
        } finally {
          reading.delete(key);
          resolve();
        }
      });
    }
    waits.push(pending);
  }
  requestScope.exit(() => void inTurn(jobs, COMMENT_CONCURRENCY));
  const enough = new AbortController();
  await Promise.race([
    Promise.all(waits),
    delay(NOTE_BUDGET_MS, undefined, { signal: enough.signal }).catch(() => undefined),
  ]);
  enough.abort();
  for (const wanted of rows) {
    const kept = notes.get(keyOf(wanted));
    const text = kept === undefined ? NOTE_PENDING : kept.text;
    if (text !== undefined) wanted.row.blockNote = text;
  }
}

/** The serving position the work queue gives each task, by `<queue repo>/<task id>`. */
async function queuePositions(
  context: ApiContext,
  url: string,
): Promise<
  | { ok: true; states: Map<string, { state: string; age: number }> }
  | { ok: false; source: string; message: string }
> {
  const queue = new QueueClient(url);
  const states = new Map<string, { state: string; age: number }>();
  const allowlist = await context.allowlist();
  for (const state of QUEUE_STATE_ORDER) {
    const read = await queue.tasks(state);
    if (!read.ok) return { ok: false, source: read.failure.source, message: read.failure.message };
    const shown = filterAllowed(
      read.value,
      (task) => task.repo,
      allowlist,
      context.health,
      "the work queue tasks",
    );
    for (const task of shown) {
      const age = Date.parse(task.exportedAt ?? "");
      states.set(`${task.repo}/${task.taskId}`, {
        state: task.queueState,
        age: Number.isNaN(age) ? 0 : age,
      });
    }
  }
  return { ok: true, states };
}

const compareId = (a: QueueRow, b: QueueRow) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * `GET /api/queue-view[?blocked=1]`: the Queue view's rows. Filters by epic, goal, type, size,
 * owner and repository are applied on the page, from the URL, over these rows.
 */
export async function queueViewRoute(request: ApiRequest, context: ApiContext): Promise<ApiReply> {
  const config = await context.config();
  const blockedOnly = request.query.get("blocked") === "1";
  const stores = await context.stores.open();
  const reads = await inTurn(
    stores.map((store) => () => readStore(store)),
    CONCURRENT_STORES,
  );

  const goalIds = new Set<string>();
  for (const read of reads) {
    if (!read.ok) continue;
    for (const issue of read.issues) if (issue.type === "goal") goalIds.add(issue.id);
  }

  let rows: { row: QueueRow; issue: Issue; store: OpenStore }[] = [];
  for (const [index, read] of reads.entries()) {
    const store = stores[index];
    if (!read.ok || store === undefined) continue;
    const byId = new Map(read.issues.map((issue) => [issue.id, issue]));
    for (const issue of orderByPriorityRank(read.issues)) {
      if (read.done.has(issue.status) || issue.type === "goal") continue;
      const blockers = openBlockers(issue, byId, read.done);
      const blocked = issue.status === "blocked" || blockers.length > 0;
      const {
        issue: _issue,
        item: _item,
        ...entry
      } = taskEntry({ issue, repo: read.repository }, goalIds);
      const row: QueueRow = {
        key: `${read.repository}:${issue.id}`,
        id: issue.id,
        displayId: issue.displayId ?? issue.id,
        repository: read.repository,
        title: issue.title,
        type: issue.type,
        status: issue.status,
        priority: issue.priority,
        blocked,
        blockers,
        entry,
      };
      if (issue.assignee !== undefined && issue.assignee !== "") row.assignee = issue.assignee;
      rows.push({ row, issue, store });
    }
  }
  if (blockedOnly) rows = rows.filter(({ row }) => row.blocked);

  await addBlockNotes(
    rows.filter(({ row }) => row.blockers.length === 0 && row.status === "blocked"),
  );

  const rankOf = (issue: Issue) => {
    const read = readRank(issue);
    return read.kind === "ranked" ? read.key : undefined;
  };
  const local = (
    a: { row: QueueRow; issue: Issue },
    b: { row: QueueRow; issue: Issue },
  ): number => {
    if (a.row.priority !== b.row.priority) return a.row.priority - b.row.priority;
    const ra = rankOf(a.issue);
    const rb = rankOf(b.issue);
    if (ra !== rb) {
      if (ra === undefined) return 1;
      if (rb === undefined) return -1;
      return ra < rb ? -1 : 1;
    }
    const age = Date.parse(a.issue.createdAt) - Date.parse(b.issue.createdAt);
    return Number.isNaN(age) || age === 0 ? compareId(a.row, b.row) : age;
  };

  let order: QueueOrder = { kind: "priority-rank-age", label: LOCAL_ORDER_LABEL };
  let sorted = [...rows].sort(local);
  if (config.queueUrl !== undefined) {
    const positions = await queuePositions(context, config.queueUrl);
    if (positions.ok) {
      const heldAs = (row: QueueRow) =>
        positions.states.get(`${queueRepo(config, row.repository)}/${row.id}`);
      for (const { row } of rows) {
        const held = heldAs(row);
        if (held !== undefined) row.queueState = held.state;
      }
      const position = (row: QueueRow) => {
        const at = (QUEUE_STATE_ORDER as readonly string[]).indexOf(row.queueState ?? "");
        return at < 0 ? QUEUE_STATE_ORDER.length : at;
      };
      sorted = [...rows].sort((a, b) => {
        const pa = position(a.row);
        const pb = position(b.row);
        if (pa !== pb) return pa - pb;
        if (pa < QUEUE_STATE_ORDER.length) {
          return (
            a.row.priority - b.row.priority ||
            (heldAs(a.row)?.age ?? 0) - (heldAs(b.row)?.age ?? 0) ||
            compareId(a.row, b.row)
          );
        }
        return local(a, b);
      });
      order = { kind: "queue", label: QUEUE_ORDER_LABEL };
    } else {
      sorted = [...rows].sort((a, b) => a.row.priority - b.row.priority || local(a, b));
      order = {
        kind: "priority",
        label: "priority: the work queue's order could not be read",
        error: { source: positions.source, message: positions.message },
      };
    }
  }

  return {
    status: 200,
    body: {
      asOf: context.now(),
      blocked: blockedOnly,
      order,
      reads: reads.map((read) =>
        read.ok
          ? { repository: read.repository, ok: true, count: read.issues.length }
          : { repository: read.repository, ok: false, error: read.error },
      ),
      rows: sorted.map(({ row }) => row),
    },
  };
}
