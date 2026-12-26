import type { BdArgv, Priority, Result } from "./model.js";
/** A parsed quick-add line (D-23). `sprint` also appears in `labels` as `sprint:<name>`. */
export interface QuickAdd {
    title: string;
    priority?: Priority;
    type?: string;
    assignee?: string;
    labels: string[];
    due?: string;
    sprint?: string;
}
export type QuickAddError = {
    kind: "empty-title";
    message: string;
} | {
    kind: "duplicate-token";
    token: string;
    message: string;
} | {
    kind: "invalid-value";
    token: string;
    message: string;
};
/** True for a real calendar date written YYYY-MM-DD. */
export declare function isCalendarDate(text: string): boolean;
/**
 * Tokens: `p0`..`p4`, `type:<t>`, `@<assignee>`, `+<label>`, `due:<YYYY-MM-DD>`, `sprint:<name>`;
 * every other token joins the title in order. Each token but `+<label>` may appear once.
 */
export declare function parseQuickAdd(line: string): Result<QuickAdd, QuickAddError>;
/** The `bd create` argv for a parsed line, with `--json` so the new id can be read back. */
export declare function createArgv(quickAdd: QuickAdd, options?: {
    parent?: string;
}): BdArgv;
