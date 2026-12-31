import type { Issue, Status } from "./model.js";
/** A row of the queue's `GET /api/queue/sessions` (ai-core `SessionOut`). */
export interface QueueSession {
    id: string;
    machine: string;
    name: string;
    state: string;
    repo?: string;
    startedAt?: string;
    lastHeartbeatAt?: string;
    endedAt?: string;
}
/** A row of the queue's `GET /api/queue/tasks` (ai-core `TaskOut`). */
export interface QueueTask {
    repo: string;
    taskId: string;
    displayId?: string;
    title?: string;
    status?: string;
    queueState: string;
    ownerSession?: string;
    exportedAt?: string;
}
/** A row of a task's `events` in `GET /api/queue/tasks/{repo}/{task_id}` (`QueueEventOut`). */
export interface QueueEvent {
    kind: string;
    ts: string;
    sessionId?: string;
}
export interface QueueParseError {
    kind: "parse-error";
    source: "the work queue";
    path: string;
    message: string;
}
export type QueueParseResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    error: QueueParseError;
};
/** The queue states in which a session holds a fenced lease on its task (ai-core D-25, F-3). */
export declare const LEASED_QUEUE_STATES: readonly string[];
/** The event the queue records when a claim grants a lease (state-machine rows T5 and T7). */
export declare const CLAIM_EVENT = "queue.task.assigned";
export declare function parseQueueSessions(json: unknown): QueueParseResult<QueueSession[]>;
export declare function parseQueueTasks(json: unknown): QueueParseResult<QueueTask[]>;
/** The `events` of a queue task detail (`GET /api/queue/tasks/{repo}/{task_id}`). */
export declare function parseQueueTaskEvents(json: unknown): QueueParseResult<QueueEvent[]>;
/** The task the queue holds a lease on for `repo` and `taskId`, or undefined for none. */
export declare function leasedTask(tasks: readonly QueueTask[], repo: string, taskId: string): QueueTask | undefined;
/** When the newest claim in a task's queue events granted its lease, or undefined for none. */
export declare function claimedAt(events: readonly QueueEvent[]): string | undefined;
/** An age as a short span: `45s`, `12m`, `3h 5m`, `2d 4h`. */
export declare function ageText(ms: number): string;
export interface SessionTask {
    repo?: string;
    id: string;
    label: string;
    title?: string;
}
export interface SessionRow {
    id: string;
    machine: string;
    name: string;
    /** The queue's state for the session; undefined when liveness is unavailable. */
    state?: string;
    currentTask?: SessionTask;
    lastHeartbeatAt?: string;
    heartbeatAge?: string;
    claimedAt?: string;
    claimAge?: string;
    /** What the claim age was read from: the queue's claim event, or the issue's `started_at`. */
    claimSource?: "queue" | "beads";
    /** The store's tasks this session is assigned that are not done. */
    assigned: number;
}
export interface SessionsView {
    source: "queue" | "beads";
    liveness: "available" | "unavailable";
    rows: SessionRow[];
    /** The sentence above the rows. */
    note: string;
}
export declare const LIVENESS_UNAVAILABLE = "Liveness is unavailable: [queue] url is not set, so these sessions come from the store's assignees alone.";
/**
 * The Sessions view without the queue: one row per assignee of a task in the store that is not
 * done, its current task the one it moved to work in progress last. No state and no heartbeat,
 * since only the queue's registry knows them.
 */
export declare function beadsSessionsView(issues: readonly Issue[], options: {
    statuses: readonly Status[];
    now: number;
}): SessionsView;
export interface QueueSessionsInput {
    sessions: readonly QueueSession[];
    /** The queue's leased tasks (LEASED_QUEUE_STATES). */
    tasks: readonly QueueTask[];
    /** Claim times from the queue's events, by `<repo>/<task_id>`. */
    claims: Readonly<Record<string, string>>;
    /** This store's issues and its name as the queue knows it, for a claim age from `started_at`. */
    issues: readonly Issue[];
    store: string;
    statuses: readonly Status[];
    now: number;
}
/**
 * The Sessions view from the queue's registry: every session with its state, the task it holds
 * a lease on, its last heartbeat, and how long ago that claim was made. The claim time is the
 * queue's claim event; a task the queue leased without one (a projection of a Beads claim) takes
 * the issue's `started_at` when the issue is in this store.
 */
export declare function queueSessionsView(input: QueueSessionsInput): SessionsView;
