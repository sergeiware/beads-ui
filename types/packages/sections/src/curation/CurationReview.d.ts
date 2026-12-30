import type { CurationRow, CurationSource } from "./types.js";
export interface CurationReviewProps {
    source: CurationSource;
    issueHref?(row: CurationRow): string | undefined;
}
/**
 * The tasks a curation pass flagged, and a card to decide each one. It brings its own reads and
 * writes through `source`, so any page can show it alone.
 */
export declare function CurationReview({ source, issueHref }: CurationReviewProps): import("react").JSX.Element;
