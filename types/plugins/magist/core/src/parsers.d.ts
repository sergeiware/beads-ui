import { type Comment, type DeletePreview, type HistoryEvent, type Issue, type Status } from "./model.js";
export interface ParseError {
    kind: "parse-error";
    source: "bd list" | "bd show" | "bd statuses" | "bd ready" | "bd history" | "bd comments" | "bd delete" | "bd create" | "bd count";
    path: string;
    message: string;
}
export type ParseResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    error: ParseError;
};
export declare function parseBdList(text: string): ParseResult<Issue[]>;
/** `bd list` rows already parsed from JSON, as a board snapshot holds them (D-26). */
export declare function parseIssueRows(rows: unknown): ParseResult<Issue[]>;
/** `bd statuses --json` already parsed from JSON, as a board snapshot holds it. */
export declare function parseStatusesJson(json: unknown): ParseResult<Status[]>;
export declare function parseBdShow(text: string): ParseResult<Issue[]>;
export declare function parseBdStatuses(text: string): ParseResult<Status[]>;
export declare function parseBdReady(text: string): ParseResult<Issue[]>;
/** Reads `bd history <id> --events --json`. */
export declare function parseBdHistoryEvents(text: string): ParseResult<HistoryEvent[]>;
/** Reads `bd comments <id> --json`: every comment on the issue, oldest first as bd lists them. */
export declare function parseBdComments(text: string): ParseResult<Comment[]>;
/**
 * Reads `bd delete <id> --dry-run --json`, with or without `--cascade`. A preview bd refused,
 * such as one with dependents outside the deletion set, carries bd's `error` text and no counts;
 * it parses to a parse error at `$.error` whose message is bd's text.
 */
export declare function parseBdDeletePreview(text: string): ParseResult<DeletePreview>;
/** Reads the new issue's hash id from `bd create --json`, as bd-new does. */
export declare function parseBdCreatedId(text: string): ParseResult<string>;
/**
 * Reads `bd count --by-status --json`: the count of each status bd grouped. bd leaves out a
 * status nothing holds, so a status missing here counts zero.
 */
export declare function parseBdCount(text: string): ParseResult<Record<string, number>>;
