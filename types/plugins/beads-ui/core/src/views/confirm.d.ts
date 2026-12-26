import type { BdArgv, DeletePreview, Issue } from "../model.js";
import { type UndoClose } from "./undo.js";
/**
 * The delete ladder (D-13) as a state machine. `previewing` runs `bd delete <id> --dry-run`; a
 * clean preview is `ready`; a preview bd refused for dependents outside the set loads the cascade
 * preview and then needs the display id typed before Delete runs with `--cascade`. Delete then
 * re-runs the same preview (`rechecking`) and writes only while it still holds: a leaf that gained
 * a dependent goes to the typed-id cascade path, and a cascade whose set changed asks for the id
 * again over the new preview. Close instead is open from every phase before a write, and runs
 * `bd close`, never `bd delete`.
 */
export type ConfirmPhase = "previewing" | "loading-cascade" | "ready" | "needs-typed-id" | "preview-failed" | "rechecking" | "close-reason" | "closing" | "close-failed" | "closed" | "deleting" | "deleted" | "failed";
export interface DependentView {
    id: string;
    displayId: string;
    title: string;
}
export interface ConfirmState {
    phase: ConfirmPhase;
    issueId: string;
    /** The status the issue had when the confirmation opened; Close instead's undo restores it. */
    status: string;
    /** What the confirmation Input must equal: the display id, else the hash id. */
    confirmToken: string;
    title: string;
    /** `bd delete --dry-run` output, shown verbatim. */
    previewText: string;
    /** The store's issues that depend on this one, directly or through others. */
    dependents: DependentView[];
    cascadeRequired: boolean;
    cascade?: DeletePreview;
    typed: string;
    closeReasonClasses: readonly string[];
    message?: string;
}
export type ConfirmEvent = {
    type: "preview-loaded";
    exitCode: number;
    stdout: string;
    stderr: string;
} | {
    type: "cascade-preview-loaded";
    exitCode: number;
    stdout: string;
} | {
    type: "recheck-loaded";
    exitCode: number;
    stdout: string;
    stderr: string;
} | {
    type: "typed";
    text: string;
} | {
    type: "close-instead";
} | {
    type: "close-class";
    name: string;
} | {
    type: "submit-close";
    reason: string;
} | {
    type: "delete";
} | {
    type: "close-finished";
    exitCode: number;
    message: string;
} | {
    type: "delete-finished";
    exitCode: number;
    message: string;
};
export declare function openDeleteConfirm(issue: Issue, issues: readonly Issue[], closeReasonClasses?: readonly string[]): ConfirmState;
export declare function deleteEnabled(state: ConfirmState): boolean;
export declare function reduceConfirm(state: ConfirmState, event: ConfirmEvent): ConfirmState;
/** The bd command the surface runs for the current phase, if any. */
export declare function nextCommand(state: ConfirmState, ifRevision?: string): BdArgv | undefined;
export interface ConfirmView {
    heading: string;
    /** Rendered with `Code`. */
    preview: string;
    dependentsLine?: string;
    /** Present when a cascade needs the typed id. */
    input?: {
        placeholder: string;
        value: string;
        matches: boolean;
    };
    closeInstead: {
        label: string;
        hotkey: string;
        enabled: boolean;
    };
    delete: {
        label: string;
        hotkey: string;
        enabled: boolean;
        cascade: boolean;
    };
    statusLine?: string;
    /** After Close instead: the guarded write back to the status it had (D-13). */
    undo?: UndoClose;
}
export declare function confirmView(state: ConfirmState, width: number): ConfirmView;
