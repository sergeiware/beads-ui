import type { Token } from "../tokens.js";
import type { TimelineView } from "./timeline.js";
/** What the terminal says of itself, from its environment, and inside tmux what tmux says. */
export interface TerminalFacts {
    term?: string;
    termProgram?: string;
    termProgramVersion?: string;
    /** Present inside tmux (TMUX is set): its allow-passthrough value and the terminal outside it. */
    tmux?: {
        passthrough?: string;
        clientTermtype?: string;
    };
}
/** Whether the terminal draws an Image's pixels, and why. */
export interface ImageVerdict {
    images: boolean;
    reason: string;
}
/**
 * Whether the terminal can show an Image (Claude Code 2.1.310): kitty, Ghostty and iTerm2 3.5 or
 * later draw its pixels; inside tmux only with allow-passthrough on and one of those outside it.
 * Anything else, or a fact that could not be read, draws the alt text.
 */
export declare function terminalImages(facts: TerminalFacts): ImageVerdict;
/** The form a picture takes on a surface. */
export type PictureForm = "image" | "svg" | "alt";
/** A picture's form: Image on a terminal that draws one, Svg off the terminal, else alt text. */
export declare const pictureForm: (surface: "terminal" | "desktop" | "vscode" | "mobile", terminalDrawsImages: boolean) => PictureForm;
/**
 * A 4-bit palette PNG of `pixels` (one palette index a pixel, row after row), palette entry 0
 * transparent, with its data in stored deflate blocks: no compressor is needed, and four bits a
 * pixel keep a picture small enough for the 100,000-character tree. At most 16 colours.
 */
export declare function palettePng(width: number, height: number, palette: readonly number[], pixels: Uint8Array): Uint8Array;
/** The most dated items the Timeline's picture draws a bar for. */
export declare const PICTURE_MAX_ITEMS = 12;
export interface TimelinePicture {
    /** The rows and columns the picture takes, in cells. */
    columns: number;
    rows: number;
    /** The Image's source, a 4-bit palette PNG, base64. */
    png: string;
    /** The Svg's source: a viewBox drawn at the full width it is given. */
    svg: string;
    /** What the picture shows, drawn where it cannot be. */
    alt: string;
}
/**
 * The Timeline's picture (D-43): each dated epic or milestone, up to PICTURE_MAX_ITEMS, as a bar
 * from the axis start to its due date in its status colour, and a line at today when today is on
 * the axis; `columns` wide, a row of cells a bar up to six. Undefined with no dated item.
 */
export declare function timelinePicture(view: TimelineView, options: {
    columns: number;
    today?: string;
    overrides?: Readonly<Partial<Record<Token, string>>>;
}): TimelinePicture | undefined;
