import type { Issue, Status, StatusCategory } from "./model.js";
import { type Token } from "./tokens.js";
import { type TimelineAxis } from "./views/timeline.js";
/** The dependency types the Roadmap draws as lines, as bd names them. */
export type RoadmapLinkKind = "blocks" | "parent-child";
export declare const ROADMAP_LINK_KINDS: readonly RoadmapLinkKind[];
export interface RoadmapItem {
    id: string;
    /** The display id, or the hash id when the issue has none. */
    label: string;
    title: string;
    type: string;
    status: string;
    category: StatusCategory;
    token: Token;
}
export interface RoadmapBar extends RoadmapItem {
    /** The bar's first day, `YYYY-MM-DD`: a sprint's start, else when work started, else created. */
    start: string;
    /** The due date, `YYYY-MM-DD`, where the bar ends. */
    due: string;
    /** Percent done: 100 once done, else the share of its children (a sprint's members) done. */
    progress: number;
    /** The bars with a line drawn into this one. */
    dependsOn: string[];
}
/** A line from `from` to `to`: `from` blocks `to`, or `from` is `to`'s parent. */
export interface RoadmapLink {
    from: string;
    to: string;
    kind: RoadmapLinkKind;
}
export interface RoadmapView {
    /** The dated epics and milestones, by due date, then priority, then age. */
    bars: RoadmapBar[];
    /** Every blocks and parent-child dependency between two bars. */
    links: RoadmapLink[];
    /** The epics and milestones with no due date, listed after the chart. */
    undated: RoadmapItem[];
    /** Dependencies with an end on an undated item: listed by count, not drawn. */
    unplacedLinks: number;
    axis: TimelineAxis | undefined;
}
/**
 * The Roadmap of `issues`: their epics and milestones, each placed by its due date as a bar from
 * its start, and the dependencies between two of them as lines. `issues` holds the rest of the
 * store too, for each bar's progress. `today` starts the axis when every due date is after it.
 */
export declare function roadmapView(issues: readonly Issue[], options: {
    statuses: readonly Status[];
    today?: string;
}): RoadmapView;
