import type { GutterCell } from "../indicators.js";
import type { Issue } from "../model.js";
import { type Token } from "../tokens.js";
import { type BandLevel, type BandLine, type BandPart, type BandSegment } from "./band.js";
/** What the band shows (D-36), kept per session in `$.store`. */
export interface Disclosure {
    level: BandLevel;
    /** The band line (a BandRead key) whose count the rows are of. */
    line: string;
    /** The count whose rows are drawn; `total` is every status, as the expand control draws. */
    part: BandPart;
    /** How many rows are drawn: band.rows, and band.rows more for each "+M more". */
    shown: number;
    /** The overview's view. */
    view: string;
    /** The task the overview details, by id. */
    detail?: string;
    /** The first row the overview's view draws: its list's, or the open detail's. */
    start: number;
    /** While a detail is open, the first row of the list it was opened from, which back restores. */
    listStart?: number;
    /** The band.level the state was chosen under: a new band.level replaces it at the next redraw. */
    basis: BandLevel;
}
export type DisclosureEvent = {
    type: "count";
    line: string;
    part: BandPart;
} | {
    type: "expand";
    line: string;
} | {
    type: "more";
} | {
    type: "collapse";
} | {
    type: "summary";
} | {
    type: "overview";
} | {
    type: "view";
    view: string;
} | {
    type: "open";
    id: string;
} | {
    type: "back";
} | {
    type: "scroll";
    start: number;
};
/** What the levels read from the band's settings. */
export interface DisclosureSettings {
    rows: number;
    level: BandLevel;
}
/** The view the overview opens on. */
export declare const OVERVIEW_DEFAULT_VIEW = "tasks";
/** The band at `settings.level`, about `line`; the rows level opens every status, as expand does. */
export declare function initialDisclosure(settings: DisclosureSettings, line: string): Disclosure;
/**
 * The state the band draws: the session's kept one, unless there is none or band.level changed
 * since it was chosen, when the band opens at the new band.level. A smaller band.rows than the
 * rows drawn keeps them; a larger one draws at least band.rows.
 */
export declare function settleDisclosure(kept: Disclosure | undefined, settings: DisclosureSettings, line: string): Disclosure;
/**
 * A press on the band. A count opens its rows, or returns to the summary when its rows are the
 * ones open; expand opens every status; "+M more" adds band.rows rows; collapse returns to
 * band.rows; summary returns to the line alone; the overview control opens the overview, or
 * leaves it; a nav press picks the overview's view; a row press opens its task's detail in the
 * overview, and back leaves the detail.
 */
export declare function reduceDisclosure(state: Disclosure, event: DisclosureEvent, settings: DisclosureSettings): Disclosure;
/** A kept state read back from `$.store`; undefined when it is not one. */
export declare function disclosureOf(value: unknown): Disclosure | undefined;
/** The statuses a count's rows are of, in the Tasks view's order, the done count last. */
export declare const ROW_GROUPS: readonly ["in_progress", "blocked", "open", "done"];
export type RowGroup = (typeof ROW_GROUPS)[number];
export declare const isRowGroup: (part: BandPart) => part is RowGroup;
/** The glyph each status count draws before its button, in the count's colour (D-43). */
export declare const ROW_GLYPHS: Readonly<Record<RowGroup, string>>;
/**
 * The count hotkeys, letters so that none fires from the prompt the way a band button's digit
 * does: the session's own line takes the count's initial, the firstmate's `[all]` line a key of
 * its own beside it.
 */
export declare const COUNT_HOTKEYS: Readonly<Record<"own" | "all", Readonly<Partial<Record<BandPart, string>>>>>;
/** The band's control hotkeys: expand, overview, "+M more", collapse and summary. */
export declare const CONTROL_HOTKEYS: {
    readonly expand: "e";
    readonly overview: "v";
    readonly more: "m";
    readonly collapse: "c";
    readonly summary: "s";
};
/** The hotkey a line's count draws with. */
export declare const countHotkey: (line: string, part: BandPart) => string | undefined;
/** One piece of a summary line as the band draws it: text, or a count's button. */
export type SummaryPiece = {
    kind: "text";
    segment: BandSegment;
} | {
    kind: "count";
    segment: BandSegment & {
        part: BandPart;
    };
    glyph?: string;
    hotkey?: string;
};
/** The columns a summary piece takes. */
export declare function pieceWidth(piece: SummaryPiece): number;
/**
 * A band line laid out in `columns`: its text, every count a button, cut at the end so that it
 * fits. A count that does not fit whole is left out, the line then ending with the cut-short
 * mark, so a narrow band drops the tail as it did when the line was one Text.
 */
export declare function summaryPieces(line: BandLine, columns: number): SummaryPiece[];
/** A task the band read for a count's rows: the issue and the store it is in. */
export interface BandTask {
    issue: Issue;
    store: string;
}
/** One row under a count: a task, or, for the drift and unpublished counts, a store. */
export interface BandRowView {
    key: string;
    label: string;
    token: Token;
    /** The task a press opens; undefined for a store's row, which is not pressable. */
    id?: string;
    /** A task row's indicator gutter (D-41), drawn left of its label. */
    gutter?: GutterCell[];
}
export interface BandRowsView {
    rows: BandRowView[];
    /** Rows "+M more" has drawn that the band's height leaves out, above the ones drawn. */
    above: number;
    /** The rows not yet drawn: "+M more" draws band.rows more of them. */
    more: number;
    /** Rows past band.rows are drawn, so collapse has something to fold. */
    collapsible: boolean;
}
/** The tasks of a count, in the Tasks view's order: by status, then priority, then age. */
export declare function orderTasks(groups: Readonly<Partial<Record<RowGroup, readonly BandTask[]>>>): BandTask[];
/** A task's row: its status glyph, priority, display id and title, cut to `width`. */
export declare function taskRowView(task: BandTask, width: number): BandRowView;
/**
 * The rows under a count: the first `shown` of `items`, of which the last `budget` are drawn when
 * the band's height holds fewer, with "+M more" for the rest. A row's label is cut to `columns`
 * less its indent and its button's brackets.
 */
export declare function bandRowsView(items: readonly BandRowView[], options: {
    shown: number;
    rows: number;
    budget: number;
}): BandRowsView;
/** The columns a row's label may take: the band's less the indent and the button's brackets. */
export declare const rowLabelColumns: (columns: number, indent: number) => number;
