import type { FeedCandidate } from "./feed.js";
import type { Result } from "./model.js";
/**
 * The feed's filter grammar: whitespace-separated `key<op>value` terms, ANDed, over every Beads
 * issue field, every metadata key by dotted path, and the feed's own keys. The core filter
 * (`filter.ts`) keeps its five keys for the board; this grammar is the feed's.
 */
export declare const FEED_FILTER_OPS: readonly [":<=", ":>=", ":<", ":>", ":!", ":"];
export type FeedFilterOp = (typeof FEED_FILTER_OPS)[number];
export type FeedFieldType = "string" | "number" | "date" | "set" | "boolean";
/** The metadata keys the open stores carry, by dotted path, with the type their values share. */
export interface FeedFilterSchema {
    metadata: ReadonlyMap<string, FeedFieldType>;
}
export interface FeedFilterTerm {
    /** The term as written. */
    text: string;
    key: string;
    op: FeedFilterOp;
    values: string[];
}
export interface FeedFilter {
    terms: FeedFilterTerm[];
}
export type FeedFilterError = {
    kind: "malformed-term";
    term: string;
    acceptedKeys: string[];
} | {
    kind: "unknown-key";
    term: string;
    key: string;
    acceptedKeys: string[];
} | {
    kind: "type-mismatch";
    term: string;
    key: string;
    message: string;
};
/** The metadata keys `candidates` carry and each key's type: one shared type, else string. */
export declare function feedFilterSchema(candidates: readonly FeedCandidate[]): FeedFilterSchema;
/** Every key a filter may name against `schema`, in the order a refusal lists them. */
export declare function acceptedFeedKeys(schema: FeedFilterSchema): string[];
/** Splits `text` into terms without checking keys or values; a term with no operator is malformed. */
export declare function tokenizeFeedFilter(text: string): Result<FeedFilterTerm[], {
    kind: "malformed-term";
    term: string;
}>;
/**
 * Parses `text` against the keys the open stores carry. An unknown key, a malformed term or a
 * value of the wrong type refuses the whole filter, naming the term; nothing is ignored.
 */
export declare function parseFeedFilter(text: string, schema: FeedFilterSchema): Result<FeedFilter, FeedFilterError>;
/** The candidates every term of `filter` keeps; `now` (epoch ms) anchors relative dates. */
export declare function applyFeedFilter(candidates: readonly FeedCandidate[], filter: FeedFilter, schema: FeedFilterSchema, now: number): FeedCandidate[];
export declare function describeFeedFilterError(error: FeedFilterError): string;
