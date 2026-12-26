import type { Issue, Result } from "./model.js";
export declare const SORT_KEYS: readonly ["priority", "created", "updated", "due", "assignee"];
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";
export interface SortSpec {
    key: SortKey;
    direction: SortDirection;
}
/** D-6: no manual rank in the MVP; priority then created is the default order. */
export declare const DEFAULT_SORT: SortSpec;
export interface SortError {
    kind: "unknown-sort";
    text: string;
    acceptedKeys: readonly SortKey[];
}
/** Returns a new, stably sorted array; ties keep their input order. */
export declare function sortIssues(issues: readonly Issue[], spec?: SortSpec): Issue[];
/** Reads a persisted sort preference such as `due` or `created:desc`. */
export declare function parseSort(text: string): Result<SortSpec, SortError>;
/** The orders the `o` hotkey steps through, the default first. */
export declare const SORT_CYCLE: readonly SortSpec[];
/** The next order for the `o` hotkey; an order outside the cycle goes back to the default. */
export declare function nextSort(spec: SortSpec): SortSpec;
/** How a sort reads in the header and in the view preferences: `priority`, `created:desc`. */
export declare function sortLabel(spec: SortSpec): string;
