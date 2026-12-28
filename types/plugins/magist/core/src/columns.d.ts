import { type Issue, type Result, type Status } from "./model.js";
import { type SortSpec } from "./sort.js";
export interface Column {
    status: Status;
    issues: Issue[];
    count: number;
    /** The configured soft limit (D-22, `views.soft_wip_limit`), when one is set for this status. */
    limit?: number;
    /** True when `count` exceeds `limit`; the surface colours the header with the `warning` token. */
    overLimit: boolean;
}
export interface ColumnsResult {
    columns: Column[];
    /** Issues whose status is not among the store's statuses; never dropped silently. */
    unplaced: Issue[];
}
export interface ColumnOptions {
    softWipLimit?: Readonly<Record<string, number>>;
    sort?: SortSpec;
    /** `views.rank` (D-6, D-21): each column in rank order, the sort settling unranked cards. */
    rank?: boolean;
}
/**
 * One column per status from `bd statuses`, ordered by category active, wip, frozen, done and
 * then by bd's own order. Which column is "done" comes from the category, never the position.
 */
export declare function buildColumns(statuses: readonly Status[], issues: readonly Issue[], options?: ColumnOptions): ColumnsResult;
export declare const SWIMLANE_MODES: readonly ["none", "assignee", "epic"];
export type SwimlaneMode = (typeof SWIMLANE_MODES)[number];
export interface Swimlane {
    /** The assignee or parent id this lane holds; "" for the unassigned or no-epic lane. */
    key: string;
    label: string;
    issues: Issue[];
}
export declare const UNASSIGNED_LANE_LABEL = "unassigned";
export declare const NO_EPIC_LANE_LABEL = "no epic";
/**
 * Rows of the board. `assignee` gives one lane per distinct assignee, sorted by name, plus an
 * unassigned lane that is always present; `epic` groups by `parent`, labelled from `lookup`.
 */
export declare function buildSwimlanes(issues: readonly Issue[], mode: SwimlaneMode, lookup?: readonly Issue[]): Swimlane[];
export interface SwimlaneModeError {
    kind: "unknown-swimlane";
    text: string;
    acceptedModes: readonly SwimlaneMode[];
}
/** Reads a persisted swimlane preference. */
export declare function parseSwimlaneMode(text: string): Result<SwimlaneMode, SwimlaneModeError>;
/** The next mode for the `s` hotkey: none, assignee, epic, then none again. */
export declare function nextSwimlaneMode(mode: SwimlaneMode): SwimlaneMode;
