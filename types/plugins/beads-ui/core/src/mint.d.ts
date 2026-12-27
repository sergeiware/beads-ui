import type { BdArgv, Issue, RandomSource, Result } from "./model.js";
export declare const SLUG_SUFFIX_ALPHABET = "abcdefghjkmnpqrstuvwxyz";
export declare const SLUG_SUFFIX_LENGTH = 4;
export declare const SLUG_BODY_MAX_CHARS = 32;
export declare const SLUG_BODY_MAX_CHARS_CHILD = 20;
/** The environment variables bd-new reads its slug body budgets from. */
export declare const SLUG_BUDGET_ENV: {
    readonly body: "AIH_SLUG_BODY_MAX_CHARS";
    readonly child: "AIH_SLUG_BODY_MAX_CHARS_CHILD";
};
export declare const SLUG_MINT_ATTEMPTS = 8;
export declare const SLUG_FALLBACK_BODY = "task";
/** The slug body budgets in characters: `body` for a top-level issue, `child` under a parent. */
export interface SlugBudgets {
    body: number;
    child: number;
}
export declare const DEFAULT_SLUG_BUDGETS: SlugBudgets;
/** bd-new's `_env_budget`: a positive integer override, else the default. */
export declare function envBudget(text: string | undefined, fallback: number): number;
/** The budgets bd-new would mint under, from the two override variables' values as read. */
export declare function slugBudgets(env: {
    body?: string | undefined;
    child?: string | undefined;
}): SlugBudgets;
/**
 * The readable body of a slug display id, from the issue's own title. A short, digit-bearing lead
 * before the first colon is dropped for a top-level issue and kept first for a child; a trailing
 * balanced parenthetical is dropped; the words fill the body budget (32 characters, 20 for a
 * child, unless `budgets` says otherwise) greedily. Never empty: a title with nothing sluggable
 * yields "task".
 */
export declare function slugifyTitle(title: string, options?: {
    child?: boolean;
    budgets?: SlugBudgets;
}): string;
export type MintError = {
    kind: "collision";
    message: string;
} | {
    kind: "bad-random";
    message: string;
} | {
    kind: "invalid-id";
    message: string;
};
export interface MintInput {
    prefix: string;
    title: string;
    child?: boolean;
    /** Display ids already in use; a candidate found here is re-drawn. */
    taken: ReadonlySet<string>;
    random: RandomSource;
    budgets?: SlugBudgets;
}
/** A fresh `PREFIX-<slug>-<4 suffix letters>` not present in `taken`. */
export declare function mintDisplayId(input: MintInput): Result<string, MintError>;
export declare const ID_POLICIES: readonly ["auto", "fleet-slug", "off"];
export type IdPolicy = (typeof ID_POLICIES)[number];
export interface IdPolicyError {
    kind: "unknown-id-policy";
    text: string;
    accepted: readonly IdPolicy[];
}
/** Reads `id_policy` from beads-ui.toml; the default is `auto`. */
export declare function parseIdPolicy(text: string): Result<IdPolicy, IdPolicyError>;
export declare const DEFAULT_ID_POLICY: IdPolicy;
/** True when any issue the store returned carries `metadata.display_id`. */
export declare function storeUsesDisplayIds(issues: readonly Issue[]): boolean;
/** Every display id in use, from metadata and from `id:` labels, as bd-new checks both. */
export declare function takenDisplayIds(issues: readonly Issue[]): Set<string>;
export type DisplayIdPlan = {
    kind: "skip";
    reason: string;
} | {
    kind: "attach";
    displayId: string;
    argv: BdArgv;
};
export interface DisplayIdPlanInput {
    policy: IdPolicy;
    /** The store's issues as last read; decides `auto` and supplies the taken ids. */
    issues: readonly Issue[];
    /** The hash id `bd create --json` returned. */
    createdId: string;
    title: string;
    /** True when the issue was created with a parent; bd-new uses the child budget then. */
    child: boolean;
    random: RandomSource;
    /** bd-new's slug body budgets; its defaults when not given. */
    budgets?: SlugBudgets;
}
/**
 * The gitleaks `aih-fleet-task-id` rule, ported from ai-harness `.gitleaks.toml` (read
 * 2026-10-21): a legacy numeric fleet task id. bd-new's `_suffix_would_trip_gate` refuses a
 * hash suffix whose `PREFIX-<suffix>` matches it, because such an id cannot be written outside
 * `.beads/`, and mints a random suffix instead.
 */
export declare const FLEET_TASK_ID_RULE: RegExp;
/**
 * The step after `bd create`: whether to mint, and the `bd update` that writes
 * `metadata.display_id` and the `id:<display_id>` label, the two-step shape bd-new uses.
 * `off` never touches either; an issue that already carries a display id keeps it.
 *
 * The suffix follows bd-new's `display_id_from_primary`: a top-level create's plain base-36
 * hash suffix is copied (`BU-2zw` gives `BU-<slug>-2zw`); a dotted child ordinal
 * (`BU-mg2.3.11`) has no suffix of its own, so four letters are drawn, as they are for a hash
 * suffix that would trip the fleet task-id rule.
 */
export declare function planDisplayId(input: DisplayIdPlanInput): Result<DisplayIdPlan, MintError>;
/** The `bd update` that writes a minted display id: `metadata.display_id` and the `id:` label. */
export declare function displayIdArgv(id: string, displayId: string): BdArgv;
/** A display id minted for a created issue whose write has not succeeded yet. */
export interface PendingDisplayId {
    id: string;
    displayId: string;
}
/**
 * What to do with a pending display id once the store's issues are read: write the same id again,
 * or stop because the issue now carries it, carries another one in its metadata or an `id:` label
 * (a published id never changes, so it is never overwritten), or is no longer in the store. It
 * never mints a second id. A surface asks it twice: over the list, then over a `bd show` of that
 * one issue read just before the write, which runs only when that second answer is still `write`.
 */
export type PendingDisplayIdStep = {
    kind: "write";
    argv: BdArgv;
} | {
    kind: "written";
} | {
    kind: "kept";
    existing: string;
} | {
    kind: "gone";
};
export declare function pendingDisplayIdStep(pending: PendingDisplayId, issues: readonly Issue[]): PendingDisplayIdStep;
/** The pending display ids as a surface stored them; anything else in the value is dropped. */
export declare function readPendingDisplayIds(stored: unknown): PendingDisplayId[];
