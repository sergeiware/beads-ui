import { type Labels, type Tier } from "../layout.js";
import type { SurfaceSetting } from "./surfaces.js";
export declare const PANEL_VIEWS: readonly ["tasks", "board", "backlog", "sprint", "detail", "timeline", "settings", "review"];
export type PanelView = (typeof PANEL_VIEWS)[number];
/** A view the nav leads to that is not built yet: pressing it says so and stays put. */
export type PlannedView = "sprint";
export interface NavEntry {
    /** A PanelView for the built-in views; any id for a view registered later (D-35). */
    view: string;
    /** The COMMANDS id whose hotkey presses it. */
    command: string;
    labels: Labels;
    /** One column wide, drawn after its key when the pane is narrow. */
    glyph: string;
    planned: boolean;
    /** The surfaces the view draws on (D-35); both when not named. */
    surfaces?: SurfaceSetting;
}
export declare const NAV_ENTRIES: readonly NavEntry[];
/** The nav's entries; `hideTasks` leaves out Tasks, as `panel.mode = native` does (T-2B.7). */
export declare const navEntries: (hideTasks?: boolean) => readonly NavEntry[];
export declare const isPanelView: (value: unknown) => value is PanelView;
/** D-28 and T-2B.1: what a press on a planned view says; the view does not change. */
export declare function plannedText(view: PlannedView): string;
export declare function hotkeyOf(command: string): string;
/** `side` beside the view, `top` a bar of short labels above it, `glyph` a bar of keys and glyphs. */
export type NavKind = "side" | "top" | "glyph";
/**
 * The side nav's width, its border included: the widest entry, `6: Settings` in the clickable
 * brackets, and the frame.
 */
export declare const SIDE_NAV_COLUMNS = 15;
/** Columns between the side nav and the view beside it. */
export declare const SIDE_NAV_GAP = 1;
export declare function navKind(columns: number, placement: string, bodyRows?: number): NavKind;
export interface NavItem {
    view: string;
    key: string;
    label: string;
    hotkey: string;
    width: number;
    planned: boolean;
    active: boolean;
}
export interface NavLayout {
    kind: NavKind;
    /** The tier the view beside or below the nav is drawn in. */
    tier: Tier;
    /** The columns the view gets: the body less the side nav, or the whole body. */
    viewColumns: number;
    items: NavItem[];
    /** The bar's rows, each within the body's width; one entry a row for the side nav. */
    rows: NavItem[][];
    gap: number;
}
/**
 * The nav in a body `columns` wide, with `active` the view now drawn. `bodyColumns`, the pane's
 * own width when the surface draws a column narrower than it, picks the tier T-2B.1 names.
 * `entries` are the views the surface draws, from the view registry (D-35).
 */
export declare function navLayout(columns: number, placement: string, bodyRows: number | undefined, active: string, bodyColumns?: number, entries?: readonly NavEntry[]): NavLayout;
