import type { BdArgv, Result } from "./model.js";
/** The review snapshot each refresher writes under its own lease token. */
export declare const reviewFileName: (token: string) => string;
export declare const REVIEW_SNAPSHOT_SCHEMA = 1;
/** The held store's review payload schema this reads (`held_cli.py review`'s REVIEW_SCHEMA). */
export declare const HELD_REVIEW_SCHEMA = 1;
/**
 * The wake marker a session drops in the refresher's `wake/` after it answers an item, so the
 * review verb runs again within a second or two rather than at the next beat (D-37). No store's
 * marker takes this name: theirs are named from an absolute path.
 */
export declare const REVIEW_WAKE_FILE = "review.json";
/** The verb was measured at 2.6 s for 300 items on host-c; a beat gives it this long. */
export declare const REVIEW_TIMEOUT_MS = 20000;
/**
 * The held tool's own invocation from `[review] command`. The ai-harness install writes the whole
 * review call (`held_cli.py review --scope group --json`), so a `review` argument and every argument
 * after it are dropped: what is left is the program every verb is run with.
 */
export declare function heldBase(command: readonly string[]): string[];
/** The beat's read: every group item, or only `unchanged` while `fingerprint` is still current. */
export declare function reviewArgv(command: readonly string[], fingerprint?: string): BdArgv;
/** One item's body, for the reader. */
export declare function showItemArgv(command: readonly string[], path: string): BdArgv;
/** Records `file`'s text as the item's answer. */
export declare function answerArgv(command: readonly string[], path: string, file: string, by?: string): BdArgv;
/** The fields of a held item's issue a review row and the Review view draw (T-2C.5). */
export interface ReviewIssue {
    id: string;
    displayId?: string;
    title: string;
    status: string;
    priority: number;
    labels: string[];
    parent?: string;
    assignee?: string;
    updatedAt: string;
    /** The store directory it was read from. */
    store: string;
}
/** One held item as the review verb prints it: its frontmatter keys, never its body. */
export declare const COSTS_OF_DELAY: readonly ["high", "medium", "low"];
export type CostOfDelay = (typeof COSTS_OF_DELAY)[number];
export declare const ANSWER_EFFORTS: readonly ["one-word", "minutes", "read"];
export type AnswerEffort = (typeof ANSWER_EFFORTS)[number];
export interface ReviewItem {
    id?: string;
    oldPath?: string;
    path: string;
    store: string;
    relpath: string;
    kind: string;
    status: string;
    session: string;
    machine: string;
    task: string;
    title: string;
    ask: string;
    createdAt: string;
    answeredAt?: string;
    answerRecordedIn?: string;
    decider?: string;
    costOfDelay?: CostOfDelay;
    answerEffort?: AnswerEffort;
    /** current, superseded, escalated or ai-resolved, as the held store's compile chooses it. */
    selection: string;
    supersededBy?: string;
    /** The issue `task` names, joined through the store inventory; absent when none was found. */
    issue?: ReviewIssue;
}
/** What one run of the review verb printed. */
export type ReviewOutput = {
    unchanged: true;
    fingerprint: string;
} | {
    unchanged: false;
    fingerprint: string;
    host: string;
    pair: string[];
    scope: string;
    pairNote?: string;
    readAt: string;
    items: ReviewItem[];
};
/** `held_cli.py review --json`'s output: the item payload, or `unchanged` and its fingerprint. */
export declare function parseReviewOutput(stdout: string): Result<ReviewOutput, string>;
/** A store the join can read: its directory, and the id prefix its issues carry. */
export interface JoinStore {
    path: string;
    name: string;
    prefix?: string;
}
/**
 * The store whose issues `task` names: the one whose prefix, with `_` read as `-` as the fleet's
 * ids write it (`AI_CLI` holds `AI-CLI-...`), starts the id; the longest such prefix wins.
 */
export declare function storeForTask<S extends JoinStore>(task: string, stores: readonly S[]): S | undefined;
/**
 * The two reads that find `tasks` in one store, closed issues included: by bd id, and by the
 * `id:<display id>` label every fleet display id carries. A task is either form, so both are read.
 */
export declare function joinArgvs(tasks: readonly string[]): BdArgv[];
/** The tasks of `items` a join reads in each store, by store directory. */
export declare function joinPlan<S extends JoinStore>(items: readonly ReviewItem[], stores: readonly S[]): Map<string, {
    store: S;
    tasks: string[];
}>;
/** One `bd list --json --brief` row as a review item's issue. */
export declare function joinedIssueOf(row: unknown, store: string): ReviewIssue | undefined;
/** Each issue of `rows` under its bd id and its display id. */
export declare function issuesByTask(rows: readonly unknown[], store: string): Map<string, ReviewIssue>;
/** One store's join as last read: the Dolt head it was read at, the tasks asked, what was found. */
export interface ReviewJoin {
    path: string;
    head: string;
    tasks: string[];
    issues: ReviewIssue[];
}
/** `items`, each with the issue its task names in `joins`, or none. */
export declare function joinItems(items: readonly ReviewItem[], joins: readonly ReviewJoin[]): ReviewItem[];
/** The review snapshot a refresher writes: the verb's last payload, joined, and when it was checked. */
export interface ReviewSnapshot {
    schema: number;
    token: string;
    /** When the verb last printed items. */
    readAt: number;
    /** When the verb last answered, changed or not. */
    checkedAt: number;
    fingerprint: string;
    host: string;
    pair: string[];
    scope: string;
    pairNote?: string;
    /** Why the last run did not answer; the items are the last ones it did. */
    error?: string;
    items: ReviewItem[];
    joins: ReviewJoin[];
}
export declare function parseReviewSnapshot(raw: string): Result<ReviewSnapshot, string>;
