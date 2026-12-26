import type { BdArgv, HistoryEvent, Issue, Result } from "../model.js";
/** The fields R-7 makes editable inline. */
export declare const EDITABLE_FIELDS: readonly ["title", "description", "status", "priority", "type", "labels", "assignee", "due", "estimate"];
export type EditableField = (typeof EDITABLE_FIELDS)[number];
export declare const DETAIL_EVENT_LIMIT = 10;
export interface FieldView {
    key: string;
    label: string;
    /** The value as drawn: whole when `label: value` fits the fields column, else cut to fit it. */
    value: string;
    editable?: EditableField;
    /**
     * For an editable field, the whole value an edit control starts from, in the form
     * `parseFieldEdit` reads back: never the cut `value`, which would write a shortened title.
     */
    raw?: string;
}
export interface MarkdownView {
    key: "description" | "design" | "acceptanceCriteria" | "notes";
    label: string;
    text: string;
}
export interface DependencyView {
    id: string;
    displayId: string;
    type: string;
    status: string;
    title: string;
    /** The row as drawn: display id, status, type and title, cut only past the view's width. */
    line: string;
}
export interface EventView {
    at: string;
    actor: string;
    type: string;
    summary: string;
    /** The row as drawn: time, actor, type and summary, cut only past the view's width. */
    line: string;
}
export interface DetailState {
    issue: Issue;
    events: HistoryEvent[];
    /** The field whose write is in flight. */
    saving?: EditableField;
    /** Set once a write succeeded: the surface re-reads the issue before the view redraws it. */
    stale: boolean;
    error?: string;
}
export type DetailEvent = {
    type: "edit-submitted";
    field: EditableField;
} | {
    type: "edit-succeeded";
} | {
    type: "edit-failed";
    exitCode: number;
    message: string;
} | {
    type: "reread";
    issue: Issue;
    events?: HistoryEvent[];
};
export declare function openDetail(issue: Issue, events: readonly HistoryEvent[]): DetailState;
export declare function reduceDetail(state: DetailState, event: DetailEvent): DetailState;
export interface DetailView {
    id: string;
    heading: string;
    fields: FieldView[];
    markdown: MarkdownView[];
    dependencies: DependencyView[];
    /** The newest ten events from `bd history --events`. */
    events: EventView[];
    savingLine?: string;
    errorLine?: string;
    /** Present while a successful write awaits its re-read: run each, then dispatch `reread`. */
    reread?: BdArgv[];
}
/**
 * A multi-line text on one line, for a one-line edit control: a line break is `\n` (a carriage
 * return `\r`, a tab `\t`) and a backslash is `\\`. `fromOneLine` reverses it exactly.
 */
export declare function toOneLine(text: string): string;
/** Reads `toOneLine`'s escapes back; a backslash before any other character stays as typed. */
export declare function fromOneLine(text: string): string;
/**
 * The longest description, in its one-line form, the Detail tab edits inline: an edit control
 * holds the whole text, and a mod tree is cut off past 100,000 serialized characters.
 */
export declare const DESCRIPTION_EDIT_MAX_CHARS = 20000;
export interface DetailViewOptions {
    /** The board's issues, to show each dependency's display id and, when bd show had none, status. */
    issues?: readonly Issue[];
    /** The view's columns: the heading and each dependency and history row may use all of them. */
    width: number;
    /** The fields column's columns, where each `label: value` row is drawn; `width` when absent. */
    fieldWidth?: number;
}
export declare function detailView(state: DetailState, options: DetailViewOptions): DetailView;
export type FieldEdit = {
    field: "title" | "description" | "status" | "type" | "assignee" | "due";
    value: string;
} | {
    field: "priority" | "estimate";
    value: number;
} | {
    field: "labels";
    value: readonly string[];
};
export type EditError = {
    kind: "no-change";
    message: string;
} | {
    kind: "invalid-value";
    message: string;
} | {
    kind: "display-id-label";
    message: string;
};
/**
 * Reads what an edit control holds back into a FieldEdit: the inverse of each field's `raw`.
 * Priority takes `1` or `P1`; an estimate takes minutes (`90`) or the drawn form (`1h 30m`);
 * labels are comma-separated; a description reads `toOneLine`'s escapes back (`\n` a line break).
 */
export declare function parseFieldEdit(field: EditableField, text: string): Result<FieldEdit, EditError>;
export declare function editArgv(issue: Issue, edit: FieldEdit): Result<BdArgv, EditError>;
