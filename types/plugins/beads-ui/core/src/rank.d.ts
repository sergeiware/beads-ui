import type { Issue, RandomSource, Result } from "./model.js";
/**
 * Manual rank (D-6): `metadata.rank` holds a fractional-index key, a base-62 string that sorts
 * by plain string comparison. A reorder writes one key between the card's new neighbours and
 * never touches another card. The key shape is the one rocicorp's `fractional-indexing`
 * defines (CC0): an integer part whose head letter gives its length (`a0`, `a1`, `Zz`, `b10`),
 * then an optional fraction that never ends in `0`.
 */
export declare const RANK_KEY = "rank";
/**
 * How many random halvings a jittered key takes inside its interval: 2^10 positions, so two
 * sessions dropping a card into the same gap at once draw the same key about once in 1,024.
 */
export declare const RANK_JITTER_STEPS = 10;
export type RankError = {
    kind: "malformed-rank";
    value: unknown;
    message: string;
} | {
    kind: "out-of-order";
    above: string;
    below: string;
    message: string;
};
/** What one issue's `metadata.rank` holds. */
export type RankRead = {
    kind: "ranked";
    key: string;
} | {
    kind: "unranked";
} | {
    kind: "malformed";
    value: unknown;
    message: string;
};
export declare function isRankKey(value: unknown): value is string;
export declare function readRank(issue: Issue): RankRead;
/**
 * A key that sorts after `above` and before `below`; either may be absent at a column's end.
 * With `random`, the key is drawn from RANK_JITTER_STEPS random halvings of the gap, so
 * concurrent reorders into one gap rarely collide (D-6); without it the key is the midpoint.
 */
export declare function keyBetween(above: string | undefined, below: string | undefined, random?: RandomSource): Result<string, RankError>;
/**
 * A column's order under rank: ranked issues by key, then every other issue (no rank, or a
 * malformed one) in the order it came in. The sort is stable, so the incoming order (the
 * default sort) settles ties and the unranked tail.
 */
export declare function orderByRank(issues: readonly Issue[]): Issue[];
/**
 * The Backlog's order under rank: priority, then rank (ranked first, by key), then age, oldest
 * first. Without rank the Backlog keeps sortIssues' priority then created.
 */
export declare function orderByPriorityRank(issues: readonly Issue[]): Issue[];
/** The ranked cards a reorder writes between: the nearest ranked card above the slot and below it. */
export interface RankNeighbours {
    above?: Issue;
    below?: Issue;
}
/**
 * The neighbours of slot `index` in `column` once `id` is taken out of it, counting slots in the
 * column's rank order (orderByRank), where the ranked cards come first. A slot inside the
 * unranked tail cannot be held without ranking the cards around it, which would renumber them,
 * so the card lands at the end of the ranked run instead.
 */
export declare function rankNeighbours(column: readonly Issue[], id: string, index: number): RankNeighbours;
