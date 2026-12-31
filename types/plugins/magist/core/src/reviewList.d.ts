import type { Result } from "./model.js";
import type { ReviewItem, ReviewSnapshot } from "./review.js";
/**
 * The machines whose items any session may draw: the snapshot's pair, or this host alone when the
 * verb named no pair. With neither, none: an item is drawn only inside a pair the verb named.
 */
export declare function pairMembers(snapshot: Pick<ReviewSnapshot, "pair" | "host">): string[];
/** `items` inside the snapshot's pair (D-38): no session draws an item from outside it. */
export declare function inPair(items: readonly ReviewItem[], snapshot: Pick<ReviewSnapshot, "pair" | "host">): ReviewItem[];
/**
 * True when `session` on `host` holds the item: its `session` is `<session>@<host>`, or names no
 * host and is `session`.
 */
export declare function holdsItem(item: Pick<ReviewItem, "session">, session: string, host: string): boolean;
/** True when the item's task is an issue `session` owns: its assignee is the session's name. */
export declare const ownsItem: (item: Pick<ReviewItem, "issue">, session: string) => boolean;
/** `pair`: every item of the snapshot, the firstmate's view; `mine`: what the session holds or owns. */
export type ReviewScope = "pair" | "mine";
/**
 * The items a session's Review view lists (D-38): on `pair` every item, on `mine` the items the
 * session holds and those whose issue it owns. A session with no name holds and owns nothing.
 */
export declare function scopedItems(items: readonly ReviewItem[], options: {
    session: string | undefined;
    host: string;
    scope: ReviewScope;
}): ReviewItem[];
export declare const REVIEW_FILTER_KEYS: readonly ["kind", "status", "selection", "session", "machine", "task", "epic", "label", "priority", "created", "updated"];
export type ReviewFilterKey = (typeof REVIEW_FILTER_KEYS)[number];
export declare const REVIEW_SELECTIONS: readonly ["current", "superseded", "escalated", "ai-resolved", "all"];
/** The filter a Review view opens with. */
export declare const DEFAULT_REVIEW_FILTER = "status:open selection:current";
export interface ReviewFilterTerm {
    key: ReviewFilterKey;
    value: string;
}
/** Whitespace-separated `key:value` terms and free words, all ANDed. */
export interface ReviewFilter {
    terms: ReviewFilterTerm[];
    /** Free text, lower-cased: each word must be in the item's title or ask. */
    words: string[];
}
export type ReviewFilterError = {
    kind: "unknown-key";
    key: string;
} | {
    kind: "invalid-value";
    key: ReviewFilterKey;
    value: string;
    message: string;
};
/**
 * The filter line's text as terms and words. A word with a colon is a term, whose key must be one
 * of REVIEW_FILTER_KEYS; any other word is free text.
 */
export declare function parseReviewFilter(text: string): Result<ReviewFilter, ReviewFilterError>;
/** True when the item matches every term and holds every word in its title or ask. */
export declare function matchesReview(item: ReviewItem, filter: ReviewFilter): boolean;
/** What the Review view's filter line holds: the text, the filter last parsed, any error. */
export interface ReviewFilterState {
    text: string;
    filter: ReviewFilter;
    error?: ReviewFilterError;
}
export declare function initialReviewFilter(): ReviewFilterState;
/** New filter text. Text that does not parse keeps the previous filter, as the Backlog's does. */
export declare function submitReviewFilter(state: ReviewFilterState, text: string): ReviewFilterState;
export declare function describeReviewFilterError(error: ReviewFilterError): string;
export declare const REVIEW_SORTS: readonly ["updated", "created", "priority", "task", "epic", "kind", "session", "label"];
export type ReviewSort = (typeof REVIEW_SORTS)[number];
/** Each sort as its control names it: updated and created say which time they order by. */
export declare const REVIEW_SORT_LABELS: Readonly<Record<ReviewSort, string>>;
export declare const REVIEW_GROUPS: readonly ["none", "task", "epic", "kind", "session"];
export type ReviewGroup = (typeof REVIEW_GROUPS)[number];
export declare const isReviewSort: (value: unknown) => value is ReviewSort;
export declare const isReviewGroup: (value: unknown) => value is ReviewGroup;
/** The item's own updated time: its answer's, else when it was held; the store keeps no other. */
export declare const reviewUpdatedAt: (item: Pick<ReviewItem, "answeredAt" | "createdAt">) => string;
/**
 * `items` ordered by `sort`: updated and created newest first, the others ascending with the items
 * that have no value last; ties by updated, newest first, then by path.
 */
export declare function sortReviewItems(items: readonly ReviewItem[], sort: ReviewSort): ReviewItem[];
export interface ReviewItemGroup {
    /** The value grouped on; "" for the items with none. */
    key: string;
    label: string;
    items: ReviewItem[];
}
/**
 * Sorted `items` cut into groups, each placed where its first item falls, so the sort orders the
 * groups as well; under `none`, one group of every item. `titleOf` names an epic by its id.
 */
export declare function groupReviewItems(items: readonly ReviewItem[], group: ReviewGroup, titleOf?: (id: string) => string | undefined): ReviewItemGroup[];
/** The value after `value` in `values`, wrapping. */
export declare function nextOf<T>(values: readonly T[], value: T): T;
/**
 * The open, current items about an issue (T-2C.7), by its bd id and its display id: what the
 * review indicator counts. Every item of the pair is counted, as the issue's Detail lists them.
 */
export declare function openReviewIndex(items: readonly ReviewItem[]): ReadonlyMap<string, readonly ReviewItem[]>;
/** The open, current items about `issue`, oldest first; none when it has none. */
export declare function openItemsOf(index: ReadonlyMap<string, readonly ReviewItem[]>, issue: {
    id: string;
    displayId?: string;
}): ReviewItem[];
