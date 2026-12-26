import { type GlyphId } from "./glyphs.js";
import type { Issue } from "./model.js";
import type { ReviewItem } from "./review.js";
import type { Token } from "./tokens.js";
/** The issues of the read a row comes from, by id and by parent. */
export interface IndicatorRead {
    readonly byId: ReadonlyMap<string, Issue>;
    readonly children: ReadonlyMap<string, readonly Issue[]>;
}
export declare function indicatorRead(issues: readonly Issue[]): IndicatorRead;
export declare const EMPTY_READ: IndicatorRead;
/**
 * What an indicator is shown: the issue, the read it came from, the sessions the host's session
 * registry holds live (D-26), undefined when no registry was read, and the open, current review
 * items of the pair by task (T-2C.7, `openReviewIndex`), undefined when none were read.
 */
export interface IndicatorContext {
    issue: Issue;
    read: IndicatorRead;
    live: ReadonlySet<string> | undefined;
    review?: ReadonlyMap<string, readonly ReviewItem[]>;
}
/** `on`: the glyph drawn; `dim`: drawn dimmed. Undefined: a blank cell. */
export type IndicatorState = "on" | "dim";
export interface Indicator {
    /** Its key in `[indicators]` and Settings. */
    readonly id: string;
    readonly glyph: GlyphId;
    readonly token: Token;
    /** Its meaning, as the legend writes it. */
    readonly label: string;
    /**
     * Reserved for a later task: kept in the registry's order and the glyph table, but drawn in
     * no gutter, legend or Settings until it detects something.
     */
    readonly planned?: boolean;
    readonly detect: (context: IndicatorContext) => IndicatorState | undefined;
}
/** D-42: an agent row's title, `<name> agent: ` or `<name> coordinator agent: `. */
export declare const AGENT_TITLE: RegExp;
/** D-42: the label the launch path sets on an agent row (an ai-harness issue). */
export declare const AGENT_LABEL = "agent";
export declare const isAgentRow: (issue: Issue) => boolean;
/**
 * D-42: the issue's in-progress agent rows, itself included when it is one. Shown when any is;
 * dimmed when the registry was read and holds none of their assignees live.
 */
export declare function detectAgent(context: IndicatorContext): IndicatorState | undefined;
/**
 * Blocked: status `blocked`, or a `blocks` dependency on an issue not closed, as the read has it
 * (or as `bd show` embedded it). A blocker the read does not hold is taken as closed: the board's
 * read holds every issue of its store that is not.
 */
export declare function detectBlocked(context: IndicatorContext): IndicatorState | undefined;
/**
 * Review (T-2C.7): at least one open, current held item of the pair is about the issue, by its bd
 * id or its display id, as its Detail lists them (D-38).
 */
export declare function detectReview(context: IndicatorContext): IndicatorState | undefined;
export declare const DEFAULT_INDICATORS: readonly Indicator[];
/** The ordered registry: every surface reads the one instance, INDICATORS. */
export declare class IndicatorRegistry {
    private readonly entries;
    constructor(entries: readonly Indicator[]);
    /** Adds `entry` at the end, or before `before`; returns what removes it again. */
    register(entry: Indicator, before?: string): () => void;
    /** Every entry, planned ones included, in order. */
    all(): readonly Indicator[];
    /** The entries a gutter, the legend and Settings draw: every one not planned. */
    built(): Indicator[];
    /** The built entries `switches` leaves on: every one the table does not set to false. */
    enabled(switches: Readonly<Record<string, boolean>>): Indicator[];
}
export declare const INDICATORS: IndicatorRegistry;
/** Below this many columns the gutter is one cell: the first indicator that fires (D-41). */
export declare const NARROW_GUTTER_COLUMNS = 48;
/** One cell of a row's gutter: an indicator's glyph, or a blank. */
export interface GutterCell {
    /** The indicator drawn, undefined for a blank. */
    id?: string;
    /** The glyph, or one space. */
    text: string;
    token?: Token;
    dim?: boolean;
}
export declare const BLANK_CELL: GutterCell;
/** The cells a gutter of `enabled` takes at `columns`: none with none enabled. */
export declare const gutterCells: (enabled: readonly Indicator[], columns: number) => number;
/**
 * What a gutter adds to a drawn tree's 100,000 characters, at most: its row Box, its Text and a
 * nested Text per glyph lit, each with a colour. Measured on a Board card under Claude Code
 * 2.1.310's test kit (2026-10-25): 124 with every cell blank, 183 with one glyph lit and 199
 * with it dimmed; 280 leaves room for both of today's glyphs lit. A card prices it
 * (BOARD_PAGE_LIMIT).
 */
export declare const GUTTER_TREE_CHARS = 280;
/** The columns a row gives its gutter: its cells and the gap after them. */
export declare const gutterColumns: (enabled: readonly Indicator[], columns: number) => number;
/**
 * A row's gutter: one cell per enabled indicator, in registry order, each its glyph or a blank,
 * so rows stay aligned; below NARROW_GUTTER_COLUMNS, one cell, the first that fires.
 */
export declare function gutterOf(context: IndicatorContext, enabled: readonly Indicator[], columns: number): GutterCell[];
/** A gutter as one line of text, blanks as spaces: what a row's label starts with in a capture. */
export declare const gutterText: (cells: readonly GutterCell[]) => string;
/** One legend line: an indicator's glyph, its ASCII form and its meaning. */
export interface LegendLine {
    id: string;
    glyph: string;
    ascii: string;
    label: string;
}
export declare const legendOf: (entries: readonly Indicator[]) => LegendLine[];
/** One legend line as text: `⟳ (*) agent: an agent is working on it`. */
export declare const legendText: (line: LegendLine) => string;
