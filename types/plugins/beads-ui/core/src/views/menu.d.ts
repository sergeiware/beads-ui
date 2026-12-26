import { type Labels } from "../layout.js";
import { type NavEntry } from "./nav.js";
import type { TaskListView } from "./panel.js";
export interface PanelAction {
    /** The COMMANDS id: its hotkey and the help's line. */
    command: string;
    /** The drawn control's element key. */
    key: string;
    labels: Labels;
    /** Where the control is drawn: the toolbar, or inside the view (a pager, the list's "+M more"). */
    place: "toolbar" | "view";
    /** True for an action on the focused task. */
    task: boolean;
}
/** What the drawn view offers right now. */
export interface ActionContext {
    /** A PanelView, or the id of a view registered later (D-35). */
    view: string;
    mine: boolean;
    swimlane: string;
    sort: string;
    undo: boolean;
    /** The Board or Backlog draws more than one page. */
    paged: boolean;
    /** The Board's swimlanes take more than one page. */
    lanesPaged: boolean;
    bandSettings: boolean;
    /** The Tasks view's "+M more" control, when it is drawn. */
    more?: string;
    /** `panel.mode = native`: the nav, and so the menu's Go to section, has no Tasks entry (T-2B.7). */
    hideTasks?: boolean;
    /** The views the surface's nav draws, from the view registry (D-35); the built-ins when not given. */
    nav?: readonly NavEntry[];
    /**
     * The Review view's controls (T-2C.6): its sort and group, and, for the firstmate, its scope
     * control's label; drawn in the view on both surfaces, and listed here for the menu.
     */
    review?: {
        sort: string;
        group: string;
        scope?: string;
    };
}
/** The actions the drawn view offers, toolbar first, in the order they are drawn. */
export declare function panelActions(ctx: ActionContext): PanelAction[];
export interface MenuItem {
    command: string;
    /** The menu row's element key. */
    key: string;
    hotkey: string;
    label: string;
}
export interface MenuSection {
    key: string;
    title: string;
    items: MenuItem[];
}
export interface MenuView {
    sections: MenuSection[];
}
/** The menu row that opens a task's review items (T-2C.7): it has no key of its own. */
export declare const REVIEW_MENU_COMMAND = "card.review";
/**
 * The options menu: the focused task's actions, then the view's, then the nav's, each with the
 * key that presses it. `task` names the focused task, when there is one.
 */
export declare function menuView(ctx: ActionContext, task?: string, reviewItems?: number): MenuView;
/** A menu row as drawn: its key, then its label, as a plain Button with a hotkey reads. */
export declare const menuItemText: (item: MenuItem) => string;
/** A key the Client hands back while it has the focus, and the command it runs. */
export interface ClientKey {
    key: string;
    command: string;
}
/** One span of a Client row's indicator gutter (D-41), its colour resolved by the hooks. */
export interface TaskClientSpan {
    text: string;
    color?: string;
    dim?: boolean;
}
export interface TaskClientRow {
    id: string;
    label: string;
    /** The row's indicator gutter, drawn before its label; absent with none enabled. */
    gutter?: TaskClientSpan[];
}
/** What the hooks hand the task list's Client: rows and keys, never behaviour. */
export interface TaskClientProps {
    rows: TaskClientRow[];
    /** The task the panel's focus is on: a left click on it opens it. */
    selected?: string;
    /** The row the options menu is drawn under, and the rows of room the Client leaves for it. */
    gapAfter?: string;
    gapRows: number;
    /** Every key the options menu lists, so the keyboard reaches each action from the Client too. */
    keys: ClientKey[];
    selectedColor: string;
}
export type TaskClientMessage = {
    kind: "select" | "open";
    id: string;
} | {
    kind: "menu";
    id: string;
    x: number;
}
/** A key the menu lists, typed while the Client has the focus; `id` the selected task, if any. */
 | {
    kind: "run";
    id?: string;
    command: string;
};
/** The keys the options menu lists, each once, in its order. */
export declare function clientKeys(ctx: ActionContext): ClientKey[];
/** The task list as the Client's props: the same rows and keys the element tree draws. */
export declare function taskClientProps(list: TaskListView, ctx: ActionContext, options: {
    selected?: string;
    gapAfter?: string;
    gapRows?: number;
    selectedColor: string;
}): TaskClientProps;
/**
 * A Client's post, read as input: a known kind about a row the Client was handed, and for `run`
 * a command among its keys. Anything else is undefined.
 */
export declare function parseTaskMessage(data: unknown, props: TaskClientProps): TaskClientMessage | undefined;
