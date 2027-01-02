import type { Result } from "./model.js";
/** The refresher counts once a minute (T-1B.4: no sooner than every 50 s, no later than 90). */
export declare const BEAT_MS = 60000;
/** A snapshot older than this is stale (T-1B.4): its refresher is taken to have stopped. */
export declare const STALE_MS = 180000;
/** A lease in `$.store` this old is expired, so another session may take it. */
export declare const LEASE_TTL_MS = 120000;
/** How long a session waits after a start for its snapshot before it reads its own counts. */
export declare const START_GRACE_MS = 90000;
/** A session's registry file older than this names a session that has closed. */
export declare const SESSION_LIVE_MS = 180000;
/** The refresher stops when no session has registered for this long. */
export declare const IDLE_EXIT_MS = 300000;
/** The refresher renews its file lease this often, apart from its minute of reads. */
export declare const RENEW_MS = 20000;
/**
 * A file lease not renewed for this long names a refresher that has stopped, killed or hung:
 * two and a half renewals. A session's minute check that finds it starts the next refresher, so
 * one runs within LEASE_DEAD_MS plus BEAT_MS of the last renewal (T-1B.4: two minutes).
 */
export declare const LEASE_DEAD_MS = 50000;
/** The `$.store` key of the lease a session takes before it starts the refresher. */
export declare const LEASE_KEY = "refresher-lease";
/**
 * The snapshot the lease holder published last, replaced only by a holder that still holds the
 * lease once its own file is written. A session reads it only when no lease names a refresher,
 * as for a pane's first paint after the refresher stopped; otherwise it reads the snapshot of
 * the token `lease.json` names (snapshotFileName).
 */
export declare const SNAPSHOT_FILE = "counts.json";
export declare const LEASE_FILE = "lease.json";
/** A refresher's lease token: 8 to 64 letters, digits, `_` or `-`, so it is safe in a file name. */
export declare const isRefresherToken: (token: unknown) => token is string;
/**
 * The snapshot each refresher writes under its own token. Only the refresher holding that token
 * writes it, so a refresher ousted while it wrote can never replace the holder's snapshot.
 */
export declare const snapshotFileName: (token: string) => string;
export declare const SESSIONS_DIR = "sessions";
export declare const SNAPSHOT_SCHEMA = 1;
/** One board snapshot per store a session's pane reads, in this directory (T-1B.4, T-1B.8). */
export declare const BOARDS_DIR = "boards";
export declare const BOARD_SCHEMA = 1;
/** `$.fs.read` reads at most 4 MiB a file, so a board snapshot past this is not written. */
export declare const BOARD_MAX_BYTES: number;
/** Where a session drops a marker after a write, so the refresher re-reads that store early. */
export declare const WAKE_DIR = "wake";
/** How often the refresher looks for wake markers. */
export declare const WAKE_POLL_MS = 1000;
/** The statuses the band counts by owner, besides the issues closed within the done window. */
export declare const COUNTED_STATUSES: readonly ["in_progress", "blocked", "open"];
export type CountedStatus = (typeof COUNTED_STATUSES)[number];
export declare const DEFAULT_DONE_WINDOW = "24h";
/** The group `bd count --by-assignee` gives the issues that have no assignee. */
export declare const UNASSIGNED = "(unassigned)";
/**
 * The host's state directory for magist: `$XDG_STATE_HOME/magist`, else
 * `$HOME/.local/state/magist`; undefined with neither.
 */
export declare function stateDirOf(env: {
    xdgStateHome?: string | undefined;
    home?: string | undefined;
}): string | undefined;
/** A done window such as `24h`, `90m`, `7d` or `2w` in milliseconds; undefined when malformed. */
export declare function windowMs(span: string): number | undefined;
/** One `bd count` a store's read runs, and the key its answer is filed under. */
export interface StoreRead {
    key: string;
    argv: string[];
}
/**
 * The reads that count a store for every owner at once: one `bd count --by-assignee` per counted
 * status, and one per done window over the issues closed since `nowMs` less the window. Their
 * number does not grow with the number of sessions.
 */
export declare function storeReads(windows: readonly string[], nowMs: number): StoreRead[];
/** `bd count --by-assignee --json`: each owner's count, `(unassigned)` for none. */
export declare function parseGroupedCount(text: string): Result<Record<string, number>, string>;
/** One store's counts by owner, or why they could not be read. */
export type StoreSnapshot = {
    path: string;
    name: string;
    ok: true;
    readAt: number;
    /** By counted status, each owner's count. */
    statuses: Record<string, Record<string, number>>;
    /** By done window, each owner's count of issues closed within it. */
    done: Record<string, Record<string, number>>;
} | {
    path: string;
    name: string;
    ok: false;
    readAt: number;
    error: string;
};
/** What one store read answered: a count's text, or why it failed. */
export type ReadAnswer = {
    key: string;
    ok: true;
    stdout: string;
} | {
    key: string;
    ok: false;
    error: string;
};
/** A store's snapshot from its reads' answers: the first failure fails the store. */
export declare function storeSnapshotOf(store: {
    path: string;
    name: string;
}, answers: readonly ReadAnswer[], readAt: number): StoreSnapshot;
/**
 * Where one store's board snapshot stands, in the host snapshot. `head` is the store's Dolt commit
 * when its issues were last read, `checkedAt` when that head was last confirmed current. A store
 * whose snapshot would pass BOARD_MAX_BYTES, or could not be read, has `ok: false` and why, and a
 * session's pane reads that store itself. `paneReads` marks the first kind: the refresher hands the
 * store to the pane for good, so the pane reads it at its own pace. A store the refresher could not
 * read is one it will try again, so the pane spaces its own reads out meanwhile.
 */
export type BoardEntry = {
    path: string;
    ok: true;
    file: string;
    head: string;
    readAt: number;
    checkedAt: number;
    bytes: number;
} | {
    path: string;
    ok: false;
    checkedAt: number;
    error: string;
    paneReads?: true;
};
/** The host snapshot the refresher writes once a minute, by write-to-temp then rename. */
export interface HostSnapshot {
    schema: number;
    /** The lease token of the refresher that wrote it. */
    token: string;
    pid: number;
    /** When the refresher last wrote it: its heartbeat. */
    beatAt: number;
    /** Set when the refresher stopped on purpose, so a session restarts it without waiting. */
    stoppedAt?: number;
    stores: StoreSnapshot[];
    /** The board snapshot of each store a live session's pane reads. */
    boards?: BoardEntry[];
    /** The ids of the sessions the session registry held live at the last beat (D-42). */
    sessions?: string[];
}
export declare function parseSnapshot(text: string): Result<HostSnapshot, string>;
/** The board snapshot file of a store directory: its path, with `/` and other marks as `_`. */
export declare const boardFileName: (path: string) => string;
/**
 * Where a board snapshot file lives in the state directory: under the token of the refresher
 * that wrote it, so a snapshot names only board files its own refresher wrote.
 */
export declare const boardPath: (token: string, file: string) => string;
/** The `bd list` fields the board, the backlog and the Mine view draw; a snapshot keeps only these. */
export declare const BOARD_FIELDS: readonly ["id", "title", "status", "priority", "issue_type", "assignee", "labels", "parent", "due_at", "created_at", "updated_at", "closed_at"];
/** One `bd list` row cut to BOARD_FIELDS and the metadata a card draws (its display id). */
export declare function boardRow(row: unknown): Record<string, unknown> | undefined;
/**
 * The heads a headsArgv query returned, one per database in its order, or undefined when the
 * answer is not one row naming a commit and a working root for each.
 */
export declare function parseHeads(text: string, count: number): string[] | undefined;
/** The commit `bd vc status --json` names: the store's Dolt head. */
export declare function parseHead(text: string): string | undefined;
/** One store's board snapshot file: `bd statuses` and the board's rows as of `head`. */
export interface BoardSnapshot {
    schema: number;
    path: string;
    name: string;
    head: string;
    readAt: number;
    /** `bd statuses --json` as bd wrote it. */
    statuses: unknown;
    /** The open issues, then the most recently closed page, each cut by boardRow. */
    issues: unknown[];
}
export declare function parseBoardSnapshot(text: string): Result<BoardSnapshot, string>;
/** A wake marker's file name and text: the store a session just wrote to, and when. */
export declare const wakeFileName: typeof boardFileName;
export declare const wakeText: (path: string, at: number) => string;
export declare function parseWake(text: string): {
    path: string;
    at: number;
} | undefined;
/** The file lease a running refresher holds and renews every RENEW_MS. */
export interface FileLease {
    token: string;
    pid: number;
    beatAt: number;
    /** The plugin build the refresher runs; builds before 0.9.4 record none. */
    version?: string;
}
export declare function parseFileLease(text: string): FileLease | undefined;
/** The plugin's manifest under its root, whose `version` is the build a refresher records. */
export declare const MANIFEST_PATH = ".claude-plugin/plugin.json";
/** The `major.minor.patch` build the manifest's text names; undefined when it names none. */
export declare function buildOf(manifest: string | undefined): string | undefined;
/**
 * True when `mine` is a later build than `held`, the one a refresher's lease records (D-26): that
 * refresher is superseded, its lease taken while it is live. A lease that records no build, or
 * one this cannot read, was written by a build before 0.9.4, so every build is later; with no
 * build of its own a refresher or session is never later, so it supersedes nothing.
 */
export declare function laterBuild(mine: string | undefined, held: string | undefined): boolean;
/**
 * True while a refresher runs: its file lease was renewed within LEASE_DEAD_MS. A refresher that
 * stops on purpose removes the lease; a killed one leaves it to go stale.
 */
export declare function refresherRunning(lease: FileLease | undefined, nowMs: number): boolean;
/** True while the snapshot's refresher runs: not stopped, its heartbeat at most STALE_MS old. */
export declare function snapshotLive(snapshot: HostSnapshot | undefined, nowMs: number): boolean;
/**
 * One session's registry file, rewritten every minute: which done windows it draws, and any
 * store it reads that the inventory does not list (a `[directory_stores]` mapping, or its own
 * store when there is no inventory), so the refresher counts those too, and the store its pane
 * reads, whose board snapshot the refresher keeps.
 */
export interface SessionEntry {
    id: string;
    seenAt: number;
    windows: string[];
    /** Each with the database prefix bd named, when it named one: a worktree's is its main tree's. */
    stores: {
        path: string;
        name: string;
        prefix?: string;
    }[];
    boards: {
        path: string;
        name: string;
        prefix?: string;
    }[];
}
export declare function parseSessionEntry(text: string): SessionEntry | undefined;
/** The registry file name of a session id: letters, digits, `.`, `_` and `-` kept, else `_`. */
export declare const sessionFileName: (id: string) => string;
/** The lease a session takes in `$.store` before it starts the refresher. */
export interface Lease {
    token: string;
    at: number;
}
export declare function leaseOf(value: unknown): Lease | undefined;
/** What a session's minute check does about the refresher (T-1B.4). */
export type Supervision = {
    kind: "snapshot";
} | {
    kind: "start";
} | {
    kind: "wait";
} | {
    kind: "direct";
};
/**
 * A running refresher with a live snapshot is drawn; a running one whose counts are older than
 * STALE_MS is drawn from this session's own reads, marked so. With no refresher running, a free
 * or expired `$.store` lease starts one, as does a lease whose start completed (the stopped
 * refresher's file lease carries its token), so a killed refresher is replaced at the next minute
 * check rather than when the lease expires. A lease taken under LEASE_TTL_MS ago whose refresher
 * never ran means a start is under way: the session waits START_GRACE_MS for its snapshot, then
 * reads its own counts, as it does at once when the lease is its own and its start failed
 * (`startFailed`); once that lease expires it tries the start again.
 *
 * A running refresher of an older build than the session's (`outdated`, BU-4af) is replaced the
 * same way: the session starts one of its own build under a free lease, whose refresher takes the
 * older one's file lease while it is live. Until then the session draws the older one's snapshot
 * when it has one under its token, and otherwise waits START_GRACE_MS, as for any start.
 */
export declare function supervise(options: {
    live: boolean;
    running: boolean;
    /** The running refresher is an older build than the session's (laterBuild). */
    outdated: boolean;
    lease: Lease | undefined;
    /** The token in the last refresher's file lease, live or stale. */
    heldBy: string | undefined;
    nowMs: number;
    startFailed: boolean;
}): Supervision;
