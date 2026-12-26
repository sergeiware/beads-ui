import type { GutterCell } from "../indicators.js";
import type { Issue, Status } from "../model.js";
import { type Token } from "../tokens.js";
/** `rest`: everything past the shown count collapses; `open`: only open tasks do; `none`: no collapse. */
export declare const COLLAPSE_RULES: readonly ["rest", "open", "none"];
export type CollapseRule = (typeof COLLAPSE_RULES)[number];
export declare const COLLAPSE_LABELS: Readonly<Record<CollapseRule, string>>;
/** D-32: both task panels, the beads-ui one alone, or Claude Code's alone. Its effect is T-2B.7's. */
export declare const PANEL_MODES: readonly ["both", "beads", "native"];
export type PanelMode = (typeof PANEL_MODES)[number];
export declare const PANEL_MODE_LABELS: Readonly<Record<PanelMode, string>>;
export interface PanelSettings {
    shown: number;
    collapse: CollapseRule;
    mode: PanelMode;
    /** The pane opens by itself at session start and at each plugin reload; off by default. */
    openAtStart: boolean;
}
export declare const DEFAULT_PANEL_SETTINGS: PanelSettings;
/** The most tasks `panel.shown` may draw before the rest collapse. */
export declare const MAX_SHOWN = 200;
export declare const isCollapseRule: (value: unknown) => value is CollapseRule;
export declare const isPanelMode: (value: unknown) => value is PanelMode;
export declare const isShownCount: (value: unknown) => value is number;
/** T-2B.7: every mode but `native` opens the panel at session start and draws the Tasks view. */
export declare const showsTasks: (mode: PanelMode) => boolean;
/**
 * The tool whose bare-name deny rule says Claude Code's task panel is retired (D-21, T-5.2). The
 * switch denies TaskCreate, TaskGet, TaskList, TaskUpdate and TodoWrite and drops
 * `CLAUDE_CODE_ENABLE_TODO_TOOLS` from `env`. The deny rule is the one read: it is only ever set
 * on purpose, where an absent env line is also every session that never turned the panel on.
 */
export declare const RETIRED_PANEL_TOOL = "TaskCreate";
/** True when a settings `permissions` value denies RETIRED_PANEL_TOOL by its bare name. */
export declare function isTaskPanelRetired(permissions: unknown): boolean;
export type TaskGroup = "in_progress" | "blocked" | "open";
export declare const TASK_GROUPS: readonly TaskGroup[];
/**
 * Each group's status glyph, from the glyph table. bd's own (`bd statuses`: ◐, ●, ○) are of
 * ambiguous East Asian width, so the table draws one-cell neighbours of them (D-43).
 */
export declare const TASK_GLYPHS: Readonly<Record<TaskGroup, string>>;
/**
 * A task's group: `blocked` by name; in progress for every other work-in-progress status
 * (in_progress, hooked, review, uat); open for the active category. Deferred, pinned and done
 * issues are not tasks the panel lists.
 */
export declare function taskGroupOf(issue: Issue, statuses: readonly Status[]): TaskGroup | undefined;
/** The tasks in the order the panel lists them: by group, then priority, then age. */
export declare function panelTasks(issues: readonly Issue[], statuses: readonly Status[]): Issue[];
export interface TaskRowView {
    id: string;
    group: TaskGroup;
    glyph: string;
    priorityToken: Token;
    /** The row as drawn: glyph, priority, display id and title, cut to the row's width. */
    label: string;
    /** The row's indicator gutter (D-41), drawn left of its label; empty with none enabled. */
    gutter: GutterCell[];
}
export interface TaskListView {
    /** The rows drawn, in order. */
    rows: TaskRowView[];
    /** Every task the list holds, collapsed ones included. */
    total: number;
    counts: Readonly<Record<TaskGroup, number>>;
    /** Tasks the collapse rule holds back; 0 when expanded or nothing collapses. */
    hidden: number;
    /** True when a "+M more" control is drawn: something collapses, or the list is expanded. */
    collapsible: boolean;
    expanded: boolean;
    /** The "+M more" control's label, or the one that collapses the list again. */
    moreLabel: string;
    /** With a row window (short height): rows before and after the window, not drawn. */
    above: number;
    below: number;
}
export interface TaskListOptions {
    statuses: readonly Status[];
    settings: PanelSettings;
    expanded: boolean;
    /** Columns for a row's label. */
    width: number;
    /** The task the focus ring is on, kept inside the window. */
    focusedId?: string;
    /** At short height: the most rows drawn, a window kept round the focused task. */
    windowRows?: number;
    /** The first row the window draws, where the surface scrolls it (the band, D-36). */
    windowStart?: number;
    /** Each row's indicator gutter (D-41); none when unset. */
    gutter?: (issue: Issue) => GutterCell[];
}
/**
 * The rows a list of `ids` draws under a window of at most `limit` (T-2B.1): all of them when
 * they fit or there is no limit; else the focused row and, while there is one, the row after it,
 * so Down always reaches a drawn row and the window follows the focus.
 */
export declare function rowWindow(ids: readonly string[], focusedId: string | undefined, limit: number | undefined, first?: number): {
    start: number;
    end: number;
};
export declare function taskListView(issues: readonly Issue[], options: TaskListOptions): TaskListView;
/** The panel settings the pane changed, kept in `$.store` until Save to file writes them. */
export interface PanelOverrides {
    shown?: number;
    collapse?: CollapseRule;
    mode?: PanelMode;
    openAtStart?: boolean;
}
export declare function panelOverridesOf(value: unknown): PanelOverrides;
export declare const withPanelOverrides: (settings: PanelSettings, overrides: PanelOverrides) => PanelSettings;
/** Reads what the Shown tasks field holds: a whole number from 1 to MAX_SHOWN. */
export declare function parseShownCount(text: string): number | undefined;
