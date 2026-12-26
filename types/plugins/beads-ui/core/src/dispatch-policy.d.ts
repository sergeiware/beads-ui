/** Cross-host carriers, in the fleet's ladder order (D-7). */
export declare const CARRIERS: readonly ["agent-mail", "buzz", "git-inbox"];
export type CarrierName = (typeof CARRIERS)[number];
/**
 * Delivery on the target host (D-6): the notifier lands what a carrier brought, then the
 * prompt-injection pointer, then the mod's submit, then the turn-end pull, which is the floor.
 */
export declare const LOCAL_RUNGS: readonly ["notifier", "prompt-injection", "mod-submit", "turn-end"];
export type LocalRungName = (typeof LOCAL_RUNGS)[number];
/** The local rungs that type into a session; never used while automatic wakes are off. */
export type ActiveRungName = "prompt-injection" | "mod-submit";
/** Every rung a dispatch's ladder record can name. */
export type RungName = CarrierName | ActiveRungName | "turn-end";
export interface DispatchPolicy {
    /** Dispatches to one session written within this many seconds go as one event. */
    coalesceWindowS: number;
    /** Past this many dispatches to one session in an hour, further ones are held. */
    maxPerSessionPerHour: number;
    /** With no shown receipt by then, the ladder tries its next local rung. */
    shownWithinS: number;
    carriers: CarrierName[];
    local: LocalRungName[];
}
export declare const DEFAULT_DISPATCH_POLICY: Readonly<DispatchPolicy>;
export type PolicyRead = {
    ok: true;
    policy: DispatchPolicy;
} | {
    ok: false;
    reason: string;
};
/**
 * The policy `beads-ui.toml` sets, its defaults where it is silent. Unreadable, with the reason
 * shown beside the dispatch, when the file does not parse or a setting is not one the ladder can
 * follow; the ladder then delivers at the next turn end only (T-W2.1). `turn-end` cannot be left
 * out of `[dispatch.local] order`, and git-inbox carries a pointer or nothing (D-7).
 */
export declare function resolveDispatchPolicy(text: string | undefined): PolicyRead;
/** The target host's event-driven wake policy, its call-time kill switch. */
export type WakePolicy = {
    state: "on";
} | {
    state: "off";
} | {
    state: "unreadable";
    reason: string;
};
/**
 * The wake policy file's text (the idle wake's `idle-wake.json`): a JSON object whose
 * `automatic_wakes` is a boolean, at schema 1. Anything else is unreadable, never a guess.
 */
export declare function parseWakePolicy(text: string): WakePolicy;
/** What the composer shows while automatic wakes are off (T-W2.1). */
export declare const WAKES_OFF = "automatic wakes off";
export type DeliveryPlan = 
/** Carriers, then the active rungs if nothing is shown in time, then the turn-end floor. */
{
    mode: "active";
    carriers: CarrierName[];
    local: ActiveRungName[];
}
/** Carriers only: the notifier's passive header lands it at the next tool call or turn end. */
 | {
    mode: "passive";
    carriers: CarrierName[];
    waiting: typeof WAKES_OFF;
}
/** Nothing sent: the session picks the dispatch up at its next turn end. */
 | {
    mode: "turn-end";
    reason: string;
};
/** The plan for one delivery, from the policy and the target host's wake policy, both read now. */
export declare function planDelivery(policy: PolicyRead, wake: WakePolicy): DeliveryPlan;
export declare const HOUR_MS = 3600000;
export type RateCheck = {
    held: false;
    count: number;
} | {
    held: true;
    count: number;
    releaseAt: number;
    reason: string;
};
/**
 * Whether one more dispatch to a session goes now: `sentAt` are the times dispatches to it were
 * sent, and at `max` in the trailing hour the next is held until the oldest of them leaves it.
 */
export declare function rateCheck(sentAt: readonly number[], nowMs: number, max: number): RateCheck;
/** A receiving session's goal, as it reports it through the receiver API (D-10). */
export type GoalReport = {
    state: "active" | "none";
    at: string;
}
/**
 * `until` is when the pause ends, where the receiver knows it. A pause with no known end holds
 * the session's dispatches until the receiver reports the goal active or none, the user
 * delivers one now, or the dispatch's own expires_at passes, so no hold outlives its dispatch.
 */
 | {
    state: "paused";
    at: string;
    until?: string;
    reason?: string;
};
export declare const GOAL_PAUSED = "goal paused";
/** A goal report from a receiver's JSON body, or why it is not one. */
export declare function parseGoalReport(body: unknown, at: string): GoalReport | string;
/**
 * Whether a dispatch to a session waits on its goal now: paused, and the pause not yet over. A
 * pause with no recorded end holds until the next goal report, or until the dispatch expires.
 */
export declare function goalHold(report: GoalReport | undefined, now: string): {
    held: false;
} | {
    held: true;
    reason: typeof GOAL_PAUSED;
    until?: string;
};
/** What a carrier, the injected line and the mod's submit say: dispatch ids and digests only. */
export interface DispatchPointer {
    subject: string;
    /** One `beads-ui dispatch <id> <body_digest>` line per dispatch. */
    text: string;
}
export declare function dispatchPointer(dispatches: readonly {
    id: string;
    body_digest: string;
}[]): DispatchPointer;
/** One rung's attempt on a dispatch, as its ladder record holds it. */
export interface RungAttempt {
    rung: RungName;
    outcome: "sent" | "failed" | "skipped";
    detail: string;
    at: string;
    /** Every dispatch id that went out in the same carried event, this one included. */
    event?: string[];
}
/** The delivery indicator's line for a dispatch's rungs: which delivered, or which failed and why. */
export declare function rungSummary(rungs: readonly RungAttempt[]): string | undefined;
