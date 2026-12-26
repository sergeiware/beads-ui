import { type ColumnsResult } from "./columns.js";
import type { Issue, Sprint, Status } from "./model.js";
export declare const SPRINT_LABEL_PREFIX = "sprint:";
export declare const BACKLOG_LABEL = "Backlog";
export type SprintSelection = {
    kind: "backlog";
} | {
    kind: "sprint";
    name: string;
};
export interface SprintInfo extends Sprint {
    /** False once its milestone is in a done-category status; a sprint with no milestone is open. */
    open: boolean;
    /** Issues carrying its label. */
    members: number;
}
export interface SprintPickerEntry {
    selection: SprintSelection;
    label: string;
    /** Issues the entry lists. */
    count: number;
    startsAt?: string;
    dueAt?: string;
    selected: boolean;
}
export interface SprintView {
    selection: SprintSelection;
    /** The selected sprint, when one is selected and known by its label or its milestone. */
    sprint?: SprintInfo;
    /** The backlog first, then every open sprint by start date, due date and name. */
    picker: SprintPickerEntry[];
    /** The selected issues as a board: one column per status (buildColumns). */
    board: ColumnsResult;
    /** The same issues as a list, in the view's order. */
    list: Issue[];
}
export interface SprintViewOptions {
    statuses: readonly Status[];
    selection: SprintSelection;
    /** The list's and each column's order; priority then created when absent. */
    order?: (issues: readonly Issue[]) => Issue[];
}
/** The sprint names `issue` is labelled with. */
export declare const sprintLabelsOf: (issue: Issue) => string[];
/** The sprint `issue` records the dates of, when it is a `milestone` titled `Sprint <name>`. */
export declare function milestoneSprintOf(issue: Issue): string | undefined;
/** A sprint milestone's start, `sprint.starts_at` in its metadata, flat or nested. */
export declare function startsAtOf(issue: Issue): string | undefined;
/** Every sprint the store names, by label or by milestone, in no particular order. */
export declare function sprintsOf(issues: readonly Issue[], statuses: readonly Status[]): SprintInfo[];
/** The issues a selection lists: a sprint's labelled members, or the unfinished issues in none. */
export declare function selectedIssues(issues: readonly Issue[], statuses: readonly Status[], selection: SprintSelection): Issue[];
export declare function sprintView(issues: readonly Issue[], options: SprintViewOptions): SprintView;
/** A selection as a URL or preference value: `backlog`, or `sprint:<name>`. */
export declare const sprintSelectionText: (selection: SprintSelection) => string;
/** The selection a stored value names; anything else is the backlog. */
export declare function parseSprintSelection(text: string): SprintSelection;
