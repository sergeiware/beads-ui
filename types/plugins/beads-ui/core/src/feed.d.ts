import { type FeedFilterError } from "./feed-filter.js";
import type { Issue, Result } from "./model.js";
import { type ReviewQueueEntry } from "./review-queue.js";
/**
 * The mobile review feed's ranking (feed design D-2): a weighted sum of bounded features over an
 * item's Beads fields, ties broken by the Review queue's own order, so a profile with every weight
 * at zero is today's Review order.
 */
export declare const FEED_KINDS: readonly ["decision", "blocker", "question", "goal-check", "task"];
export type FeedKind = (typeof FEED_KINDS)[number];
export declare const FEED_FEATURES: readonly ["priority", "value", "owner", "unblocks", "age", "due", "kind"];
export type FeedFeature = (typeof FEED_FEATURES)[number];
/** An item the feed may show, as the server assembles it from a store or the review source. */
export interface FeedCandidate {
    /** Stable across reads: `<store>/<issue id>` or `held/<item>`. */
    key: string;
    kind: FeedKind;
    /** The allowlisted repository the item comes from. */
    store: string;
    /** The Review queue's entry for the item, whose order breaks every tie. */
    entry: ReviewQueueEntry;
    waitsOnOwner: boolean;
    /** When the item started waiting on the owner; its creation time when absent. */
    waitingSince?: string;
    /** The goals design's alignment A_i, 0 to 1; 0 where no goal is known. */
    alignment?: number;
    /** Open items it unblocks within `blocks_depth` (unblocksCount), or no data. */
    unblocks: number | "no-data";
}
export type FeedFeatureValue = number | "missing";
export type BuryRule = {
    kind: "until_date";
    date: string;
} | {
    kind: "until_priority";
    priority: number;
} | {
    kind: "until_closed";
    store: string;
    issue: string;
} | {
    kind: "until_reviewed";
    decision: string;
} | {
    kind: "forever";
};
export interface BuryEntry {
    key: string;
    /** The store of the buried item. */
    store: string;
    rule: BuryRule;
    at: string;
}
export interface FeedItem {
    key: string;
    kind: FeedKind;
    store: string;
    title: string;
    priority?: number;
    entry: ReviewQueueEntry;
    features: Record<FeedFeature, FeedFeatureValue>;
    /** The value input V_i = C_i (1 + beta A_i), when the composite is known. */
    value?: number;
    unblocks: number | "no-data";
    rank: number;
    /** Up to three largest weighted terms, largest first, then a "missing <feature>" per missing one. */
    reason: string[];
    waitsOnOwner: boolean;
    /** The bury rule that just released it. */
    resurfaced?: BuryRule;
}
export type FeedWeights = Record<FeedFeature, number>;
export type FeedKindWeights = Record<FeedKind, number>;
export interface FeedProfile {
    name: string;
    mode: "score" | "sort";
    weights: FeedWeights;
    kindWeights: FeedKindWeights;
    filter: string;
    /** Show the first N and fold the rest; 0 shows everything. */
    focusLimit: number;
    /** For `mode = "sort"`: filter keys, `-` first for descending. */
    sort: string[];
}
/** The `[feed.value]` and `[feed.features]` defaults of the feed design's configuration. */
export interface FeedSettings {
    valueSource: "composite" | "metadata";
    valueKey: string;
    valueCap: number;
    beta: number;
    unblocksCap: number;
    blocksDepth: number;
    ageCapDays: number;
    dueWindowDays: number;
}
export declare const DEFAULT_FEED_SETTINGS: FeedSettings;
/** The three profiles every deployment starts with. */
export declare const DEFAULT_FEED_PROFILES: readonly FeedProfile[];
export interface ProfileError {
    kind: "invalid-profile";
    /** The offending key, dotted: `weights.priority`, `focus_limit`. */
    key: string;
    message: string;
}
/**
 * A profile from its TOML table or state-file copy (`weights`, `kind_weights`, `filter`, `mode`,
 * `focus_limit`, `sort`). A value out of range rejects the profile and names its key.
 */
export declare function parseFeedProfile(name: string, value: unknown): Result<FeedProfile, ProfileError>;
/** Who waits on whom over blocks edges; built by blocksGraph. */
export interface BlocksGraph {
    /** The open issues that list `id` as a blocks dependency. */
    dependents(id: string): readonly string[];
    /**
     * Whether `id` has a blocks edge to an issue the graph was not given, such as one in a store
     * this deployment may not read, or an `external:` reference.
     */
    crossesUnread(id: string): boolean;
}
/**
 * Who each issue unblocks: an issue listing `{type: "blocks", id: X}` waits on X, so it is one of
 * X's dependents. Only open dependents count. `issues` is every issue the deployment may read,
 * closed ones included, so an edge to any other id is an edge into what it cannot read.
 */
export declare function blocksGraph(issues: readonly Issue[]): BlocksGraph;
/**
 * The distinct open items reachable from `id` over blocks edges within `depth` steps, or no data
 * when `id` has a blocks edge into what the deployment cannot read, never a count of zero.
 */
export declare function unblocksCount(id: string, graph: BlocksGraph, depth: number): number | "no-data";
/** One candidate scored under `profile`: its features, rank and reason. */
export declare function scoreFeedItem(candidate: FeedCandidate, profile: FeedProfile, settings: FeedSettings, now: number): FeedItem;
/** Score mode: rank highest first, then the Review queue's order. */
export declare function compareFeedItems(a: FeedItem, b: FeedItem): number;
/** What a bury rule reads: the item's current priority, and which issues and decisions are done. */
export interface BuryContext {
    now: number;
    closed?: (store: string, issue: string) => boolean;
    reviewed?: (decision: string) => boolean;
}
/** Whether `rule` releases an item whose current priority is `priority`. */
export declare function buryReleased(rule: BuryRule, priority: number | undefined, context: BuryContext): boolean;
export interface FeedOptions {
    settings?: FeedSettings;
    /** Epoch milliseconds, for age, due and relative dates. */
    now: number;
    buried?: readonly BuryEntry[];
    closed?: BuryContext["closed"];
    reviewed?: BuryContext["reviewed"];
}
export interface FeedFold {
    /** Items below the focus limit. */
    count: number;
}
export interface Feed {
    items: FeedItem[];
    /** One entry for everything past the focus limit; absent when nothing is folded. */
    fold?: FeedFold;
    /** Items a bury rule still holds out of the feed. */
    buried: number;
}
/**
 * The feed under `profile`: filtered, bury rules applied, scored and ordered, then cut at the
 * focus limit. A filter that does not parse against the candidates' keys refuses the feed.
 */
export declare function rankFeed(candidates: readonly FeedCandidate[], profile: FeedProfile, options: FeedOptions): Result<Feed, FeedFilterError>;
