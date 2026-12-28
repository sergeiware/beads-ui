import type { Priority } from "../model.js";
/**
 * Fits text to `width` columns on one line: whitespace runs become one space, and an overlong
 * string ends in the glyph table's `text.more`. Counts code points, so a wide glyph still counts as one column.
 */
export declare function truncate(text: string, width: number): string;
export declare function priorityBadge(priority: Priority): string;
/** "as of 01:12:04" from the surface clock's ISO stamp; the stamp itself when it has no time. */
export declare function asOf(stamp: string): string;
/**
 * An ISO-shaped local stamp, `YYYY-MM-DDTHH:MM:SS`, from the surface clock's milliseconds and the
 * surface's offset from UTC in minutes (a JavaScript `Date`'s `getTimezoneOffset()`).
 */
export declare function clockStamp(ms: number, offsetMinutes: number): string;
/** The store's name as the header shows it: the last segment of its directory. */
export declare function storeName(path: string): string;
/** The most a mod `Markdown` or `Code` block holds. */
export declare const BLOCK_MAX_CHARS = 10000;
/** Fits a multi-line block to `max` characters, ending a cut one with a line that says so. */
export declare function fitBlock(text: string, max?: number): string;
