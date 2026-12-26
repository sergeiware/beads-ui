import type { Issue } from "./model.js";
export declare const COST_METRIC = "claude_code.cost.usage";
export declare const TOKEN_METRIC = "claude_code.token.usage";
export declare const SESSION_ATTRIBUTE = "session.id";
/** Token counts by Claude Code's `type` attribute. */
export interface TokenCounts {
    input: number;
    output: number;
    cacheRead: number;
    cacheCreation: number;
}
export interface SessionUsage {
    sessionId: string;
    costUsd: number;
    tokens: TokenCounts;
}
export interface CostExportError {
    kind: "parse-error";
    source: "the cost export";
    /** 1-based line of the export that could not be read. */
    line: number;
    message: string;
}
export type CostExportResult = {
    ok: true;
    value: Map<string, SessionUsage>;
} | {
    ok: false;
    error: CostExportError;
};
/**
 * Every session's cost and tokens in an OTLP JSON Lines export. A delta series is summed; a
 * cumulative one, as an exporter set to cumulative temporality writes it, gives its last value.
 * A blank line is skipped; a line that is not JSON fails the read and names the line.
 */
export declare function parseCostExport(text: string): CostExportResult;
export interface IssueCost {
    id: string;
    label: string;
    title: string;
    closedAt?: string;
    sessionId: string;
    /** How many closed issues name the same session: its usage is the session's, on each. */
    sessionIssues: number;
    /** Undefined when the export holds nothing for the session. */
    usage?: {
        costUsd: number;
        tokens: TokenCounts;
        totalTokens: number;
    };
}
/** Each closed issue that names the session that closed it, with that session's usage. */
export declare function costPerIssue(issues: readonly Issue[], usage: ReadonlyMap<string, SessionUsage>): IssueCost[];
