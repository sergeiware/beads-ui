import type { BdArgv } from "./model.js";
export declare const issueIdArg: (id: string) => string;
export declare const statusArg: (status: string) => string;
/** Every issue in the store, closed ones too: the Node adapter's list (packages/bd-node). */
export declare function listArgv(): BdArgv;
/** How many closed issues the board reads: one page of the done column (BOARD_PAGE_LIMIT). */
export declare const CLOSED_PAGE_SIZE = 25;
/**
 * The board's reads (D-29, T-1B.8): every issue not closed, then the most recently closed ones,
 * newest first, up to one page of the done column; never every closed issue.
 */
export declare function boardReadArgvs(): [open: BdArgv, closed: BdArgv];
/**
 * A band count's tasks (D-36): the issues of one stored status, `assignee`'s alone when given,
 * and for the done count those closed after `closedAfter`, as the count's own `bd count` reads.
 */
export declare function countTasksArgv(status: string, options?: {
    assignee?: string;
    closedAfter?: string;
}): BdArgv;
/**
 * The Timeline's own reads (T-2B.9): every closed issue of each of `types`, one read a type, as
 * bd 1.3 takes one `--type` a call. The board's reads hold the open ones and only the newest
 * closed page, so an epic or milestone closed before that page comes from these.
 */
export declare function timelineReadArgvs(types: readonly string[]): BdArgv[];
/**
 * Analytics' reads (T-3.3): every issue not closed, then every one closed after `closedAfter`
 * (`YYYY-MM-DD` or a UTC RFC 3339 stamp), the window's done issues; never the whole store.
 */
export declare function analyticsReadArgvs(closedAfter: string): [open: BdArgv, closed: BdArgv];
/** How many closed issues were closed before `closedBefore`, by status (`bd count`). */
export declare function closedBeforeCountArgv(closedBefore: string): BdArgv;
/** Every issue carrying `label`, closed ones too: a sprint's members for its burndown (D-5). */
export declare function labelledArgv(label: string): BdArgv;
/** The store's Dolt head: its commit changes with every write, so it says when to re-read. */
export declare function headArgv(): BdArgv;
/**
 * Every named database's Dolt head and working root in one query on the server the store bd runs in
 * uses (`@@<db>_head`, D-13 of the web app design), columns `h<i>` and `w<i>` for `databases[i]`.
 * The working root moves on rows not yet committed, which leave the head where it was.
 */
export declare function headsArgv(databases: readonly string[]): BdArgv;
/** The store bd finds from the directory it runs in, or `no_beads_directory`. */
export declare function whereArgv(): BdArgv;
export declare function statusesArgv(): BdArgv;
export declare function readyArgv(): BdArgv;
export declare function showArgv(id: string): BdArgv;
export declare function historyArgv(id: string): BdArgv;
/** Every comment on an issue, oldest first; `bd show --json` leaves them out. */
export declare function commentsArgv(id: string): BdArgv;
/**
 * Adds a comment, written by `actor` when given (bd records it as the comment's author), else
 * by bd's own default. The text is the one positional after `--`, so a text that starts with
 * "-" is never read as a flag.
 */
export declare function commentAddArgv(id: string, text: string, actor?: string): BdArgv;
/** Links `id` to `target` by an edge that blocks neither. */
export declare function relateArgv(id: string, target: string): BdArgv;
/** The guarded status write: bd exits 13 and writes nothing when `shown` is stale. */
export declare function moveArgv(id: string, to: string, shown: string): BdArgv;
export declare function closeArgv(id: string, reason?: string, ifRevision?: string): BdArgv;
export declare function reopenArgv(id: string): BdArgv;
export declare function deletePreviewArgv(id: string): BdArgv;
export declare function cascadePreviewArgv(id: string): BdArgv;
/**
 * The destructive write. Without `cascade` this is the plain delete of an issue bd previewed with
 * no dependents; core never builds the orphaning `--force` for an issue that has them.
 */
export declare function deleteArgv(id: string, options: {
    cascade: boolean;
}): BdArgv;
