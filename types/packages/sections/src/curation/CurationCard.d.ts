import { type Issue } from "../../../../plugins/beads-ui/core/src/index.js";
import { type CurationSource } from "./types.js";
/** What a task's open suggestions propose, each kind once, for its row in the list. */
export declare function curationHints(issue: Issue): string[];
export interface CurationCardProps {
    repo: string;
    issue: Issue;
    source: CurationSource;
    /** Where another task the card names can be opened. */
    hrefOf(issue: Issue): string | undefined;
    /** Reads the task again, after a decision or when it changed under the card. */
    reload(): Promise<void>;
    /** Called once the task is read again, with what to say of it. */
    onRead(said: string): void;
}
export declare function CurationCard({ repo, issue, source, hrefOf, reload, onRead }: CurationCardProps): import("react").JSX.Element;
