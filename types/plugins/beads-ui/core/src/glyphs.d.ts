export type GlyphKind = "status" | "priority" | "type" | "control" | "view" | "indicator" | "text";
export interface Glyph {
    readonly glyph: string;
    /** Printable ASCII, drawn in place of `glyph` under `[indicators] ascii = true`. */
    readonly ascii: string;
    readonly kind: GlyphKind;
    readonly meaning: string;
}
export declare const GLYPHS: {
    readonly "pane.open": Glyph;
    readonly "pane.close": Glyph;
    readonly "row.open": Glyph;
    readonly "row.menu": Glyph;
    readonly "move.earlier": Glyph;
    readonly "move.later": Glyph;
    readonly "list.above": Glyph;
    readonly "list.below": Glyph;
    readonly "status.in_progress": Glyph;
    readonly "status.blocked": Glyph;
    readonly "status.open": Glyph;
    readonly "status.done": Glyph;
    readonly "band.expand": Glyph;
    readonly "band.overview": Glyph;
    readonly "view.tasks": Glyph;
    readonly "view.board": Glyph;
    readonly "view.backlog": Glyph;
    readonly "view.sprint": Glyph;
    readonly "view.detail": Glyph;
    readonly "view.timeline": Glyph;
    readonly "view.settings": Glyph;
    readonly "view.review": Glyph;
    readonly "indicator.agent": Glyph;
    readonly "indicator.blocked": Glyph;
    readonly "indicator.review": Glyph;
    readonly "text.more": Glyph;
    readonly "text.separator": Glyph;
    readonly "text.becomes": Glyph;
};
export type GlyphId = keyof typeof GLYPHS;
/** `id`'s glyph, or its ASCII form when `ascii`. */
export declare const glyphOf: (id: GlyphId, ascii?: boolean) => string;
/** True when `char` is a glyph of the table. */
export declare const isTableGlyph: (char: string) => boolean;
/**
 * `text` with every table glyph replaced by its ASCII form: what a surface draws under
 * `[indicators] ascii`, so a glyph a core view model wrote reaches the screen in either form.
 */
export declare function asciiOf(text: string): string;
