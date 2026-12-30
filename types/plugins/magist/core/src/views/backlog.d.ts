import { type FilterState } from "../filter.js";
import type { Issue, Status } from "../model.js";
import { type SortSpec } from "../sort.js";
import { type Token } from "../tokens.js";
import { type PageView } from "./board.js";
export interface BacklogRow {
    id: string;
    displayId: string;
    priority: string;
    priorityToken: Token;
    type: string;
    assignee: string;
    title: string;
    /** The created date, YYYY-MM-DD. */
    created: string;
}
export interface BacklogView {
    /** The rows on the drawn page. */
    rows: BacklogRow[];
    /** Which rows are drawn of every row the filter kept; `pages` is 1 when they all fit. */
    page: PageView;
    /** Open issues before the filter. */
    total: number;
    /** The filter's error, such as an unknown key with the accepted keys; the rows are unchanged. */
    filterLine?: string;
}
/**
 * The rows one Backlog page draws in the mod, which keeps a large store's drawing under the mods
 * API's 100,000-character tree limit; the other rows are a page step away.
 */
export declare const BACKLOG_PAGE_SIZE = 60;
export interface BacklogOptions {
    statuses: readonly Status[];
    filter: FilterState;
    readyIds?: ReadonlySet<string>;
    sort?: SortSpec;
    /** `views.rank`: with no `sort` given, priority then rank then age (orderByPriorityRank). */
    rank?: boolean;
    /** Width of the title column; the display id is cut to `idWidth`. */
    titleWidth: number;
    idWidth?: number;
    /** Rows per page; every row on one page when absent. */
    pageSize?: number;
    /** The page drawn, clamped to the last; the first when absent. */
    page?: number;
}
/**
 * The open issues (status category `active`; just `open` when bd returned no statuses), sorted by
 * priority then created unless another sort is given, through the filter that last parsed.
 */
export declare function backlogView(issues: readonly Issue[], options: BacklogOptions): BacklogView;
