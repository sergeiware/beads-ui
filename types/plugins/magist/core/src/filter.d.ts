import type { Issue, Result } from "./model.js";
export declare const FILTER_KEYS: readonly ["type", "label", "assignee", "sprint", "ready"];
export type FilterKey = (typeof FILTER_KEYS)[number];
export interface FilterTerm {
    key: FilterKey;
    value: string;
}
/** Whitespace-separated `key:value` terms, ANDed. */
export interface Filter {
    terms: FilterTerm[];
}
export declare const EMPTY_FILTER: Filter;
export type FilterError = {
    kind: "unknown-key";
    key: string;
    acceptedKeys: readonly FilterKey[];
} | {
    kind: "malformed-term";
    term: string;
    acceptedKeys: readonly FilterKey[];
} | {
    kind: "invalid-value";
    key: FilterKey;
    value: string;
    message: string;
};
export interface ReadySetMissing {
    kind: "ready-set-missing";
    message: string;
}
export declare function parseFilter(text: string): Result<Filter, FilterError>;
/**
 * Keeps the issues every term matches. `ready:` reads the set of ids `bd ready --json` returned
 * (open, with no open blocking dependency), which the surface supplies.
 */
export declare function applyFilter(issues: readonly Issue[], filter: Filter, context?: {
    readyIds?: ReadonlySet<string>;
}): Result<Issue[], ReadySetMissing>;
/** What the filter Input holds: the last text, the last filter that parsed, and any error. */
export interface FilterState {
    text: string;
    filter: Filter;
    error?: FilterError;
}
export declare const EMPTY_FILTER_STATE: FilterState;
/** Submits new filter text. A text that does not parse keeps the previous filter, so the list does not change. */
export declare function submitFilter(state: FilterState, text: string): FilterState;
export declare function describeFilterError(error: FilterError): string;
