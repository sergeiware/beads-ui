import type { Comment, Issue } from "../model.js";
import type { ReviewItem } from "../review.js";
import { type ReviewFilterState, type ReviewGroup, type ReviewScope, type ReviewSort } from "../reviewList.js";
/** The heading of the Detail's Review section. */
export declare const REVIEW_HEADING = "Review";
/** How many held items the section draws at a time; the rest are a page away. */
export declare const REVIEW_PAGE_ROWS = 12;
/**
 * The most body characters one reader page draws: a mod tree is cut off past 100,000 serialized
 * characters, and a body's escapes, the reader's own controls and the pane's chrome come beside it.
 */
export declare const READER_PAGE_CHARS = 24000;
/** The `[review]` line the Detail draws while the command is unset. */
export declare const REVIEW_UNSET_TEXT = "Held items are not read: set [review] command in your own beads-ui.toml, such as command = [\"held_cli.py\"].";
/** `2026-10-25T02:00:00Z` as `2026-10-25 02:00`; any other text as it is. */
export declare const stampText: (iso: string) => string;
/** One `[blocked ...]` transition comment (ai-harness `scripts/bd_block.py`), its fields read. */
export interface BlockedTransition {
    stamp: string;
    from: string;
    why?: string;
    waitsOn?: string;
    toDone?: string;
    toInProgress?: string;
    by?: string;
}
/**
 * The issue's latest transition comment when it is a `[blocked ...]` one: a later `[unblocked ...]`
 * means the issue no longer waits on what the earlier one named. Comments are read oldest first.
 */
export declare function latestBlocked(comments: readonly Comment[]): BlockedTransition | undefined;
/**
 * The held item a `waits on` value names, as its `docs/held/<dir>/<file>.md` part: the value is
 * `owner:<held path>` or `decision:<held path>`, projects-relative or absolute. Undefined for any
 * other wait (a party, a date, a rider, a doc's decision anchor).
 */
export declare function heldPathOf(waitsOn: string | undefined): string | undefined;
/** A short key for an item's row and its reader: its session directory and file name. */
export declare const itemKey: (item: ReviewItem) => string;
/** One held item's row in the Review section. */
export interface ReviewRow {
    key: string;
    path: string;
    /** `<kind>: <title>`, the row's pressable label. */
    label: string;
    ask: string;
    /** The status, the selection when not current, the session, and the held and answered times. */
    meta: string;
    /** The issue's latest blocked transition waits on this item. */
    waitedOn: boolean;
}
/** One bd blocker: an open issue this one is blocked by, or its blocked transition's fields. */
export interface BlockerRow {
    key: string;
    line: string;
}
export interface ReviewSection {
    heading: string;
    rows: ReviewRow[];
    /** The page of rows drawn, of `pages`. */
    page: number;
    pages: number;
    blockers: BlockerRow[];
    /** The line saying how to set `[review] command`, while it is unset. */
    unset?: string;
    /** Why the review snapshot could not be read, or what its last run reported. */
    note?: string;
}
/**
 * Every held item about `issue`: those whose task is its bd id or its display id, and the one its
 * latest blocked transition waits on, whoever holds them (D-38). Current items first, each group
 * oldest first, as the held store lists them.
 */
export declare function itemsForIssue(issue: Pick<Issue, "id" | "displayId">, items: readonly ReviewItem[], transition: BlockedTransition | undefined): {
    item: ReviewItem;
    waitedOn: boolean;
}[];
/** The issue's bd blockers: each open blocked-by link, then its blocked transition's fields. */
export declare function blockerRows(issue: Pick<Issue, "dependencies">, transition: BlockedTransition | undefined, known?: (id: string) => {
    title?: string;
    status?: string;
} | undefined): BlockerRow[];
/**
 * The Review section of an issue's Detail: its held items, REVIEW_PAGE_ROWS at a time from `page`,
 * and its bd blockers. Undefined when it has neither, so the Detail draws no section. With
 * `command` unset no held item is drawn, only the blockers and the line saying how to set it.
 */
export declare function reviewSection(input: {
    issue: Pick<Issue, "id" | "displayId" | "dependencies">;
    items: readonly ReviewItem[];
    comments: readonly Comment[];
    configured: boolean;
    page?: number;
    note?: string;
    known?: (id: string) => {
        title?: string;
        status?: string;
    } | undefined;
}): ReviewSection | undefined;
/**
 * A body cut into pages of at most `max` characters, each ending at a line break where one falls
 * in the page, so a long body is read a page at a time and no drawing passes the tree limit.
 */
export declare function readerPages(body: string, max?: number): string[];
/** The session a held item's `session` names: `<slug>@<host>`, read as its slug. */
export declare const slugOf: (session: string) => string;
/**
 * The turn an answer hands the session (D-39, D-33's fixed form). With `commit`, `held_cli.py
 * answer` recorded the text; without it (Send to session) nothing was recorded. The item's fields
 * are cut to one line each, and Sergei's text sits verbatim in a fence no text inside can close.
 */
export declare function answerTurn(input: {
    item: Pick<ReviewItem, "path" | "kind" | "title" | "session">;
    text: string;
    commit?: string;
    /** The session the turn starts in; it holds the item when its name is the item's slug. */
    session: string | undefined;
}): string;
/** The view's heading, and its nav label. */
export declare const REVIEW_VIEW_TITLE = "Review";
/**
 * Items a pane page draws. A row is three lines and about 900 characters of tree, so a page of
 * 25 stays far under the 100,000-character limit beside the pane's chrome.
 */
export declare const REVIEW_LIST_PAGE_ITEMS = 25;
export type ReviewListEntry = {
    kind: "group";
    key: string;
    label: string;
    count: number;
} | {
    kind: "item";
    row: ReviewRow;
};
export interface ReviewListView {
    /** `Review: 3 of 12 items, the pair's (host-a, host-c)`. */
    heading: string;
    /** What the scope control says, and what its key switches to; undefined without a toggle. */
    scope?: {
        label: string;
        next: string;
    };
    sort: string;
    group: string;
    /** When the refresher last read the held store, and its last run's failure. */
    read?: string;
    filterError?: string;
    entries: ReviewListEntry[];
    page: number;
    pages: number;
    /** Items the filter kept, of `total` in scope. */
    shown: number;
    total: number;
    /** Said in place of the rows when the filter kept none. */
    empty?: string;
    /** The line saying how to set `[review] command`, while it is unset. */
    unset?: string;
    note?: string;
}
/**
 * The Review view's model. `items` are the snapshot's, inside its pair; `scoped` the ones the
 * session's scope keeps (D-38). `firstmate` draws the scope control: `pair` lists every item,
 * `mine` the session's own.
 */
export declare function reviewListView(input: {
    scoped: readonly ReviewItem[];
    scope: ReviewScope;
    firstmate: boolean;
    pair: readonly string[];
    filter: ReviewFilterState;
    sort: ReviewSort;
    group: ReviewGroup;
    page?: number;
    pageItems?: number;
    configured: boolean;
    /** The snapshot's read time as a local stamp. */
    readStamp?: string;
    note?: string;
    titleOf?: (id: string) => string | undefined;
}): ReviewListView;
