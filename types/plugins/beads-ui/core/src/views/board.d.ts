import { type SwimlaneMode } from "../columns.js";
import { type Filter } from "../filter.js";
import type { BdArgv, Issue, RandomSource, Result, Status, StatusCategory } from "../model.js";
import { type RankError } from "../rank.js";
import type { SortSpec } from "../sort.js";
import { type Token } from "../tokens.js";
/** bd's exit status for a refused `--if-status` guard: the shown status was stale. */
export declare const STALE_WRITE_EXIT = 13;
export interface LoadError {
    /** The bd read that failed: `bd list`, or `bd statuses` when no statuses are known yet. */
    command: string;
    /** null when the read did not finish and has no exit status. */
    exitCode: number | null;
    message: string;
}
export interface PendingMove {
    from: string;
    to: string;
}
/** A reorder shown at once and not yet confirmed: the card's `metadata.rank` before and after. */
export interface PendingRank {
    /** undefined when the card had no rank. */
    from: unknown;
    to: string;
}
export interface BoardState {
    loaded: boolean;
    issues: Issue[];
    statuses: Status[];
    /** The surface clock's stamp for the last good load. */
    loadedAt?: string;
    /** The last failed load; the board keeps showing the last good one meanwhile. */
    loadError?: LoadError;
    /** Moves shown optimistically and not yet confirmed, by issue id. */
    pending: Readonly<Record<string, PendingMove>>;
    /** The last move another actor won (bd exit 13). */
    conflict?: {
        id: string;
        shown: string;
        attempted: string;
    };
    /** The last move that failed for another reason. */
    moveError?: {
        id: string;
        exitCode: number;
        message: string;
    };
    /** Reorders shown optimistically and not yet confirmed, by issue id (views.rank). */
    ranking?: Readonly<Record<string, PendingRank>>;
    /** The last reorder another actor won: the card changed before its rank was written. */
    rankConflict?: {
        id: string;
    };
    /** The last reorder that failed for another reason; exitCode null when bd never ran it. */
    rankError?: {
        id: string;
        exitCode: number | null;
        message: string;
    };
    /** Issue ids to re-read with `bd show` (showArgv) and feed back as `issue-refreshed`. */
    refresh: string[];
}
export type BoardEvent = {
    type: "load-succeeded";
    issues: Issue[];
    statuses: Status[];
    at: string;
} | {
    type: "load-failed";
    command?: string;
    exitCode: number | null;
    message: string;
} | {
    type: "move-requested";
    id: string;
    to: string;
} | {
    type: "move-succeeded";
    id: string;
} | {
    type: "move-failed";
    id: string;
    exitCode: number;
    message: string;
} | {
    type: "issue-refreshed";
    issue: Issue;
} | {
    type: "rank-requested";
    id: string;
    key: string;
} | {
    type: "rank-succeeded";
    id: string;
    key: string;
} | {
    type: "rank-failed";
    id: string;
    exitCode: number | null;
    message: string;
};
export declare const INITIAL_BOARD_STATE: BoardState;
export declare function reduceBoard(state: BoardState, event: BoardEvent): BoardState;
export type MoveError = {
    kind: "unknown-issue";
    message: string;
} | {
    kind: "unknown-status";
    message: string;
} | {
    kind: "same-status";
    message: string;
} | {
    kind: "move-pending";
    message: string;
};
/**
 * What picking `to` in a card's Move to control does: the guarded `bd update`, and the event that
 * shows the move at once. The surface dispatches the event, runs the argv, then dispatches
 * `move-succeeded` or `move-failed` with bd's exit status.
 */
export declare function planMove(state: BoardState, id: string, to: string): Result<{
    argv: BdArgv;
    event: BoardEvent;
}, MoveError>;
export type RankPlanError = MoveError | RankError | {
    kind: "same-place";
    message: string;
};
/** A planned reorder: the event that shows it, and what the write is checked against. */
export interface RankPlan {
    event: Extract<BoardEvent, {
        type: "rank-requested";
    }>;
    /** The card's drawn status, which guards the write as a move's is. */
    shown: string;
    /** The ranked neighbours the key falls between, by id; the server re-reads their keys. */
    above?: string;
    below?: string;
}
/**
 * What dropping `id` at slot `index` of its own column does under views.rank (D-6): a key
 * between the slot's ranked neighbours, written to the card alone, so no other card is
 * renumbered. `index` counts slots in the column's drawn order with the card taken out.
 */
export declare function planRank(state: BoardState, id: string, index: number, random: RandomSource): Result<RankPlan, RankPlanError>;
export interface CardView {
    id: string;
    displayId: string;
    title: string;
    priority: string;
    priorityToken: Token;
    assignee: string;
    /** The Move to options: every other status, in column order. */
    moveTargets: string[];
    pending: boolean;
}
export interface ColumnHeaderView {
    status: string;
    /** The status category, which the surface groups columns by (Mockups: one Box per group). */
    category: StatusCategory;
    label: string;
    count: number;
    token: Token;
    overLimit: boolean;
}
/** Which page of a list is drawn: `from` to `to` (1-based, inclusive) of `total` items. */
export interface PageView {
    /** What the surface keys the page by: a cell's `cellKey`, or `lanes`. */
    key: string;
    page: number;
    pages: number;
    from: number;
    to: number;
    total: number;
}
export interface LaneView {
    key: string;
    label: string;
    /** One card list per column, aligned with `columns`: the cell's page that is drawn. */
    cells: CardView[][];
    /** Each cell's page, aligned with `cells`; `pages` is 1 when the cell fits. */
    pages: PageView[];
}
export interface BoardView {
    loading: boolean;
    asOf?: string;
    /** The columns the drawn lane page shows: every column, unless `columnWindow` says otherwise. */
    columns: ColumnHeaderView[];
    /** The swimlanes on the drawn lane page. */
    lanes: LaneView[];
    /** Which swimlanes are drawn; `pages` is 1 when every lane fits. */
    lanePage: PageView;
    /**
     * Set when the drawn page is one lane split by columns, as one card in each of its columns
     * would pass the budget: `from` to `to` (1-based) of `total` columns. The lane page steps them.
     */
    columnWindow?: {
        from: number;
        to: number;
        total: number;
    };
    /** Issues whose status bd did not list: the drawn page of them. */
    unplaced: CardView[];
    unplacedPage: PageView;
    errorLine?: string;
    conflictLine?: string;
    filterLine?: string;
}
export interface BoardViewOptions {
    /** Width of one column in terminal columns; every string is cut to fit it. */
    columnWidth: number;
    swimlane?: SwimlaneMode;
    softWipLimit?: Readonly<Record<string, number>>;
    filter?: Filter;
    readyIds?: ReadonlySet<string>;
    sort?: SortSpec;
    /** `views.rank`: each column in rank order (buildColumns). */
    rank?: boolean;
    /**
     * Pages the board so the drawn tree stays within a budget: a mod tree is cut off past 100,000
     * serialized characters. Without it every card is drawn on one page.
     */
    pageLimit?: BoardPageLimit;
    /** The page each cell shows, by `cellKey`; the first page when absent. */
    pages?: Readonly<Record<string, number>>;
    /** The lane page shown; the first when absent. */
    lanePage?: number;
    /** The page of unplaced cards shown; the first when absent. */
    unplacedPage?: number;
}
/**
 * The board's drawing budget, in estimated serialized characters. Lanes are grouped into lane
 * pages that fit `budget` with `minPerCell` cards per cell, and each lane page draws the most
 * cards per cell page, up to `perCell`, that still fit. A lane that does not fit with one card
 * per cell is split by columns instead, into windows that do.
 *
 * Every card's Move to carries every status, so a card costs `card`, plus `cardText` for each
 * terminal column of its width, plus `option` and `nameChar` per serialized character of the name
 * for each status. A header carries its status twice (key and label), a pager three times.
 */
export interface BoardPageLimit {
    perCell: number;
    /** The cards per cell a lane page keeps room for before it takes another lane. */
    minPerCell: number;
    budget: number;
    /** One card's fixed part: its lines' props, the Move to's own props, the detail button. */
    card: number;
    /** Per column of width: the id, title and assignee lines are each cut to the width. */
    cardText: number;
    /** One Move to option beside its status name. */
    option: number;
    /** Per serialized character of a status name, wherever it is drawn. */
    nameChar: number;
    /** A paged cell's back and more controls with the range between them, beside its status. */
    pager: number;
    /** One column header, drawn in every lane, beside its status. */
    header: number;
    /** A lane's own label and boxes. */
    lane: number;
}
/**
 * The mod's budget, from the drawing measured with `claude plugin test` (2026-10-21): an option
 * is `{"value":<name>},`, 11 characters beside the quoted name; a card with one option and 90
 * characters of text lines serialized to 773, so 666 beside them, and 700 leaves room for longer
 * press handles and the pending mark. Each button also draws in the clickable affordance
 * (T-2C.14), PRESS_TREE_CHARS a button: one on a card, two on a pager; its indicator
 * gutter (D-41), GUTTER_TREE_CHARS a card; and its accented frame (T-2C.12),
 * CARD_FRAME_TREE_CHARS a card. The tests at 600 cards
 * (hooks/pane.test.ts), with this store's nine statuses and with 30 statuses of 40 characters,
 * hold every page under 100,000 with the rest of the pane; the 70,000 leaves room for the
 * header, toolbar, nav and lines, whose own buttons the affordance grew by about 8,000.
 */
export declare const BOARD_PAGE_LIMIT: BoardPageLimit;
/** The key a cell's page goes by: the lane's key and the column's status. */
export declare const cellKey: (laneKey: string, status: string) => string;
/** The page `delta` steps from `page`, wrapping from the last page to the first and back. */
export declare function stepPage(page: number, pages: number, delta: number): number;
/** The page of `total` items, `size` to a page, that `wanted` names, clamped to the last one. */
export declare function pageOf(key: string, total: number, size: number, wanted?: number): PageView;
export declare function boardView(state: BoardState, options: BoardViewOptions): BoardView;
