import type { CurationDecision, Issue } from "../../../../plugins/beads-ui/core/src/index.js";
/** One flagged task and the store it came from. */
export interface CurationRow {
    repo: string;
    issue: Issue;
}
/**
 * A refused decision: nothing was written. `stale` means the task changed. Any other error leaves
 * open whether the write happened, so the card is read again before the next decision.
 */
export declare class CurationRefusal extends Error {
    readonly stale: boolean;
    constructor(message: string, stale: boolean);
}
/** Everything the section asks of the app that shows it; it reads no store and no address itself. */
export interface CurationSource {
    list(): Promise<{
        rows: CurationRow[];
        problems: string[];
    }>;
    /** The whole task, since a list row can leave its long fields out. */
    read(repo: string, id: string): Promise<Issue>;
    /** Writes one decision, and throws a CurationRefusal when it was surely not written. */
    decide(repo: string, id: string, decision: CurationDecision & {
        shown: Record<string, string>;
    }): Promise<void>;
}
