import type { Issue } from "./model.js";
import { type CostOfDelay, type ReviewItem } from "./review.js";
/** The next action each section holds, in the order the view draws them. */
export declare const REVIEW_ACTIONS: readonly ["answer", "unblock", "prompt"];
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];
/**
 * The scale ai-harness's curation scorer writes `metadata.value` and `metadata.effort` on
 * (`bd_curation_metadata.py`, FIBONACCI_ENUM). A value off it is not a curation value.
 */
export declare const CURATION_SCALE: readonly number[];
/** An issue as the queue reads it, with the repository of the store it came from. */
export interface QueueIssue {
    issue: Issue;
    repo: string;
    /** Whether a blocked task waits on the owner (recorded wait or open held item); undefined when unknown. */
    waitsOnOwner?: boolean;
}
export interface ReviewQueueEntry {
    /** Unique across the queue: `held:<path>` or `task:<repo>:<id>`. */
    key: string;
    /** The last sort key: a held item's path, a task's display id or bd id. */
    id: string;
    action: ReviewAction;
    source: "held" | "task";
    /** A held item's kind as the held store writes it, or a task's issue type. */
    kind: string;
    title: string;
    /** The issue's priority (a held item's joined issue); absent sorts after every priority. */
    priority?: number;
    /** The curation `value`; absent sorts after every item that has one. */
    impact?: number;
    /** The curation `effort`. */
    size?: number;
    createdAt?: string;
    /** The parent epic's id. */
    epic?: string;
    /** The goals the issue serves through a `relates-to` edge. */
    goals: string[];
    /** The issue type. */
    type?: string;
    /** The owning session's name, without its host. */
    owner?: string;
    repo?: string;
    /** The task's bd id. */
    task?: string;
    item?: ReviewItem;
    issue?: Issue;
    /** Whether a blocked task waits on the owner; false hides it from the default Unblock queue. */
    waitsOnOwner?: boolean;
}
/** `metadata[key]` as the curation scorer writes it, a number or its decimal spelling. */
export declare function curationOf(issue: Issue | undefined, key: "value" | "effort"): number | undefined;
/** The goals `issue` serves: its `relates-to` edges to an issue in `goalIds` (goals design D-2). */
export declare function goalsOf(issue: Issue | undefined, goalIds: ReadonlySet<string>): string[];
/**
 * A held item as a queue entry in the answer section. Priority, impact and size come from its
 * joined issue; with none it has no priority and no impact, and sorts after those that do.
 */
export declare function heldEntry(item: ReviewItem, joined?: QueueIssue, goalIds?: ReadonlySet<string>): ReviewQueueEntry;
/** A task as a queue entry: a blocked task in the unblock section, any other in prompt. */
export declare function taskEntry(task: QueueIssue, goalIds?: ReadonlySet<string>): ReviewQueueEntry;
export declare function reviewDelayOf(entry: ReviewQueueEntry): {
    level: CostOfDelay;
    fromPriority?: number;
} | undefined;
export declare const needsOwner: (entry: ReviewQueueEntry) => boolean;
/**
 * Cost of delay first (highest first), then answer effort (shortest first). Rated items break
 * ties by age, followed by priority (P0 first), impact (highest first), age and id.
 */
export declare function compareQueueEntries(a: ReviewQueueEntry, b: ReviewQueueEntry): number;
export declare const sortQueueEntries: (entries: readonly ReviewQueueEntry[]) => ReviewQueueEntry[];
/** The filters the Review URL carries, under these query keys, in this order. */
export declare const QUEUE_FILTER_KEYS: readonly ["epic", "goal", "type", "size", "owner", "repo"];
export type QueueFilterKey = (typeof QUEUE_FILTER_KEYS)[number];
export declare const REVIEW_QUEUE_FILTER_KEYS: readonly ["epic", "goal", "type", "size", "owner", "repo", "outcome", "priority", "impact", "blocked-state"];
export type ReviewQueueFilterKey = (typeof REVIEW_QUEUE_FILTER_KEYS)[number];
/** Each key's accepted values; an entry matches one of a key's values, and every key given. */
export type QueueFilters = Partial<Record<ReviewQueueFilterKey, string[]>>;
export declare function isReviewBlocked(entry: ReviewQueueEntry): boolean;
export declare function reviewFilterValues(entry: ReviewQueueEntry, key: ReviewQueueFilterKey): string[];
export declare function matchesQueueFilters(entry: ReviewQueueEntry, filters: QueueFilters): boolean;
/** Each key's values deduplicated and sorted, empty keys dropped, so equal filters compare equal. */
export declare function normalizeQueueFilters(filters: QueueFilters): QueueFilters;
/**
 * The filters as a query string without its `?`: `type=bug,task&size=3`. Values are
 * percent-encoded, so a comma inside one is `%2C` and the bare comma only separates values.
 */
export declare function encodeQueueFilters(filters: QueueFilters): string;
/**
 * The filters a Review URL's query carries (with or without its `?`). Keys other than the filter
 * keys are ignored, a value that is not valid percent-encoding is dropped, and a key given twice
 * keeps the values of both.
 */
export declare function decodeQueueFilters(query: string): QueueFilters;
/** `query` with its filter keys replaced by `filters`; every other parameter is kept, in place. */
export declare function withQueueFilters(query: string, filters: QueueFilters): string;
/** A read the queue was built without, such as the held store's review command. */
export interface QueueReadFailure {
    /** What was read, as the view names it: `held review`, a store's name. */
    source: string;
    /** The exit code, or null when the read ended without one (a timeout, a signal). */
    exitCode: number | null;
    detail?: string;
}
export interface ReviewQueueState {
    entries: ReviewQueueEntry[];
    filters: QueueFilters;
    failures: QueueReadFailure[];
}
export declare const INITIAL_REVIEW_QUEUE: ReviewQueueState;
export type ReviewQueueEvent = {
    type: "loaded";
    entries: readonly ReviewQueueEntry[];
    failures?: readonly QueueReadFailure[];
} | {
    type: "set-filter";
    key: ReviewQueueFilterKey;
    values: readonly string[];
} | {
    type: "clear-filters";
} | {
    type: "open-url";
    query: string;
};
export declare function reduceReviewQueue(state: ReviewQueueState, event: ReviewQueueEvent): ReviewQueueState;
export interface ReviewQueueSection {
    action: ReviewAction;
    entries: ReviewQueueEntry[];
}
export interface ReviewQueueView {
    /** One per action, in REVIEW_ACTIONS order, each sorted; a section with no entry is kept. */
    sections: ReviewQueueSection[];
    /** Entries the filters kept. */
    shown: number;
    /** Entries before the filters. */
    total: number;
    /** The filters as the URL's query, without its `?`. */
    query: string;
    /** One line per failed read, naming it and its exit code. */
    failureLines: string[];
    /**
     * What an empty list says. "nothing to review" only when every read answered and none had an
     * item; a list emptied by the filters, or by a failed read, says so instead.
     */
    emptyText?: string;
}
export declare const NOTHING_TO_REVIEW = "nothing to review";
export type ReviewQueueSort = "priority" | "impact" | "blocked" | "manual";
export declare function reviewQueueView(state: ReviewQueueState, sort?: ReviewQueueSort, manual?: readonly string[]): ReviewQueueView;
