import type { Issue, Result } from "./model.js";
export declare const DEFAULT_CLOSE_REASON_CLASSES: readonly ["done", "superseded", "duplicate", "stale", "rejected"];
export declare const CLOSE_REASON_CLASS: RegExp;
export declare function defaultCloseReason(classes?: readonly string[]): string;
/** Translate the shown status or assignee into bd close's atomic revision guard. */
export declare function closeGuardRevision(issue: Issue, guard: {
    ifStatus?: string;
    ifAssignee?: string;
}): Result<string, {
    kind: "stale" | "missing-revision";
    message: string;
}>;
export declare function validCloseReason(reason: string, classes: readonly string[]): boolean;
export declare function closeReasonHelp(classes: readonly string[]): string;
