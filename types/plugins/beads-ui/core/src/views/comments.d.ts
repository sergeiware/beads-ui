import type { Comment, Result } from "../model.js";
/**
 * The most characters the comment bodies take together: a mod tree is cut off past 100,000
 * serialized characters, and the Detail view draws the issue's own fields and text besides.
 */
export declare const COMMENTS_MAX_CHARS = 30000;
export interface CommentRow {
    id: string;
    author: string;
    /** `YYYY-MM-DD HH:MM`. */
    at: string;
    /** The author and time as drawn, cut only past the view's width. */
    line: string;
    /** The body as a Markdown block holds it; one cut to the budget ends in a line that says so. */
    text: string;
}
export interface CommentsView {
    heading: string;
    rows: CommentRow[];
}
/**
 * Every comment, newest last. The bodies share COMMENTS_MAX_CHARS, newest first, each at most
 * BLOCK_MAX_CHARS; a body past what is left says how to read it whole, so no comment is dropped.
 */
export declare function commentsView(issueId: string, comments: readonly Comment[], options: {
    width: number;
}): CommentsView;
/**
 * Reads what the comment control holds into the text `bd comments add` writes: `\n` is a line
 * break and `\\` a backslash, as in the description's one-line control. Refuses an empty one.
 */
export declare function parseCommentDraft(text: string): Result<string, string>;
