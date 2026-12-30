import type { Issue, Status, StatusCategory } from "../model.js";
import { type Token } from "../tokens.js";
import { type RasterCell } from "./raster.js";
/** The issue types the Timeline places: epics, and milestones such as D-5's `Sprint <name>`. */
export declare const TIMELINE_TYPES: readonly string[];
export declare const isTimelineIssue: (issue: Issue) => boolean;
/** The UTC day number of a stamp's `YYYY-MM-DD` start; undefined when it names no real day. */
export declare function dayOf(stamp: string): number | undefined;
/** A status's category as `bd statuses` lists it; bd 1.3's built-in one when it is not listed. */
export declare function statusCategory(name: string, statuses: readonly Status[]): StatusCategory;
export interface TimelineEntry {
    id: string;
    /** The display id, or the title when the issue has none; cut to fit when drawn. */
    label: string;
    category: StatusCategory;
    token: Token;
}
export interface TimelineItem extends TimelineEntry {
    /** The due date, `YYYY-MM-DD`. */
    due: string;
    day: number;
    /** Where the due date sits on the axis: 0 at its start, 1 at its end. */
    position: number;
}
export interface TimelineAxis {
    start: string;
    end: string;
}
export interface TimelineView {
    /** The dated items, by due date, then priority, then age. */
    items: TimelineItem[];
    /** The epics and milestones with no due date, listed after the axis. */
    undated: TimelineEntry[];
    /** From the earliest due date, or today when every one is later, to the latest. */
    axis: TimelineAxis | undefined;
}
/**
 * The Timeline of `issues`: their epics and milestones, each placed by its due date. `today`, a
 * stamp, starts the axis when every due date is after it.
 */
export declare function timelineView(issues: readonly Issue[], options: {
    statuses: readonly Status[];
    today?: string;
}): TimelineView;
/** `beside`: the label left of its bar, from the wide tier; `above`: the label on its own line. */
export type TimelinePlacement = "beside" | "above";
export declare const timelinePlacement: (width: number) => TimelinePlacement;
/** Columns the due date takes after a bar. */
export declare const DUE_COLUMNS = 10;
/** The widest a Raster may be (Claude Code 2.1.310). */
export declare const RASTER_MAX_COLUMNS = 512;
export interface TimelineRow {
    id: string;
    /** The label cut to the room it is drawn in. */
    label: string;
    due: string;
    token: Token;
    category: StatusCategory;
    /** The bar's cells: `filled` of `columns` coloured, from the axis start to the due date. */
    columns: number;
    filled: number;
    /** A Text row's line, for a surface with no Raster: the due date then the label. */
    line: string;
}
export interface TimelineLayout {
    placement: TimelinePlacement;
    /** In the `beside` placement, the columns the label takes. */
    labelColumns: number;
    rows: TimelineRow[];
    undated: {
        id: string;
        label: string;
    }[];
    /** The summary line above the items, cut to the width. */
    summary: string;
    /** The axis line, `start to end`, cut to the width; empty with no dated item. */
    axisLine: string;
    /** The undated list's heading. */
    undatedHeading: string;
    /** The line drawn in place of the axis when no item has a due date. */
    emptyLine: string;
    /** With a row window: the items, dated then undated, before and after it, not drawn. */
    above: number;
    below: number;
}
export interface TimelineWindow {
    /** The item the focus ring is on, kept inside the window. */
    focusedId?: string;
    /** The most items drawn, dated and undated together. */
    rows?: number;
}
/**
 * The Timeline at a view `width`: in the wide tier each label beside its bar, below it the label
 * above; every line, bar and label within `width`. With `shownRows.rows`, at most that many items,
 * the dated then the undated as one list, in a window that follows the focus as the Tasks view's
 * does (T-2B.1).
 */
export declare function timelineLayout(view: TimelineView, width: number, shownRows?: TimelineWindow): TimelineLayout;
/** A bar's colour by its status category, as 0xRRGGBB: D-19's status tokens for a Raster. */
export declare const RASTER_COLORS: Readonly<Record<StatusCategory, number>>;
/** A bar's cells: `filled` spaces on `color`, then the track, a dim dot a cell. */
export declare function barRun(columns: number, filled: number, color: number): RasterCell[];
/** A one-row Raster's `cells` for a bar (barRun), as Claude Code's Raster reads them. */
export declare function barCells(columns: number, filled: number, color: number): string;
