import type { HistoryEvent, Issue, Status, StatusCategory } from "./model.js";
import type { SprintInfo } from "./sprint-view.js";
export declare const DAY_MS = 86400000;
/** How many weeks Analytics looks back unless asked otherwise. */
export declare const ANALYTICS_DEFAULT_WEEKS = 12;
/** The most weeks one read may cover. */
export declare const ANALYTICS_MAX_WEEKS = 52;
/** How many closed issues the cycle-time rolling average takes, the newest one included. */
export declare const ROLLING_WINDOW = 5;
/** One move of an issue into a status, at a time in milliseconds. */
export interface StatusChange {
    at: number;
    status: string;
}
/**
 * The statuses `issue` moved through, oldest first, from its events: `created` opens it,
 * `status_changed` names the status it moved to, `closed` and `reopened` close and reopen it.
 * bd lists events newest first by a one-second stamp, so the list is read back to front, and
 * events inside one second can come in either order: `created` goes first among them, and the
 * list always ends on the issue's own status, which is the one fact no ordering can get wrong.
 * With no event that moves it, the issue's `created_at`, `started_at` and `closed_at` stand in.
 */
export declare function statusChanges(issue: Issue, events: readonly HistoryEvent[]): StatusChange[];
/** One issue with what Analytics reads of it. */
export interface IssueFlow {
    issue: Issue;
    changes: StatusChange[];
}
export interface ThroughputWeek {
    /** The week's first day, `YYYY-MM-DD`. */
    start: string;
    closed: number;
}
export interface CycleTimePoint {
    id: string;
    label: string;
    /** When it was done, `YYYY-MM-DD`. */
    closed: string;
    /** From its first move into a work-in-progress status to its last move into a done one. */
    days: number;
    /** The mean of this point and the ROLLING_WINDOW - 1 closed before it. */
    rollingAverage: number;
}
export interface FlowDay {
    day: string;
    counts: Record<StatusCategory, number>;
}
export interface AgingItem {
    id: string;
    label: string;
    title: string;
    status: string;
    assignee?: string;
    /** Since it last moved into a work-in-progress status. */
    days: number;
}
export type Burndown = {
    kind: "drawn";
    sprint: string;
    members: number;
    days: {
        day: string;
        remaining?: number;
        ideal: number;
    }[];
} | {
    kind: "none";
    message: string;
};
export interface AnalyticsView {
    range: {
        start: string;
        end: string;
        weeks: number;
    };
    throughput: ThroughputWeek[];
    cycleTime: CycleTimePoint[];
    /** Done issues with no move into a work-in-progress status, left out of cycle time. */
    closedWithoutStart: number;
    cumulativeFlow: FlowDay[];
    burndown: Burndown;
    aging: AgingItem[];
}
export interface AnalyticsOptions {
    statuses: readonly Status[];
    /** The time to measure at, in milliseconds. */
    now: number;
    weeks?: number;
    /** Issues done before the window starts that `flows` leaves out: the done band's floor. */
    doneBefore?: number;
    /** The sprint the burndown draws, with its dates; none draws no burndown. */
    sprint?: SprintInfo;
    /**
     * The sprint's members with their changes, those done before the window too, kept apart from
     * `flows` so they never count twice in the cumulative flow; `flows`' labelled issues when unset.
     */
    members?: readonly IssueFlow[];
}
/**
 * Analytics over `flows`: every issue not done before the window, each with its status changes.
 * The window is the `weeks` whole weeks ending on the day of `now`.
 */
export declare function analyticsView(flows: readonly IssueFlow[], options: AnalyticsOptions): AnalyticsView;
/** The categories in the order the cumulative flow stacks them, done at the bottom. */
export declare const FLOW_ORDER: readonly StatusCategory[];
/**
 * The sprint a burndown draws when none is asked for: the open sprint with dates that started
 * last on or before `now`, else the open sprint that starts first.
 */
export declare function currentSprint(sprints: readonly SprintInfo[], now: number): SprintInfo | undefined;
