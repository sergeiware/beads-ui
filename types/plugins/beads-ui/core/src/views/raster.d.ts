import type { Token } from "../tokens.js";
/** A Raster cell's colour for the terminal's own default. */
export declare const RASTER_DEFAULT_COLOR = 16777216;
/** The bytes of one cell. */
export declare const RASTER_CELL_BYTES = 12;
export interface RasterCell {
    codePoint: number;
    /** 0xRRGGBB, or RASTER_DEFAULT_COLOR. */
    color: number;
    background: number;
}
export declare function base64(bytes: Uint8Array): string;
/** `cells`, row after row, as a Raster's `cells` prop. */
export declare function rasterCells(cells: readonly RasterCell[]): string;
/** A Raster's `cells` read back: what the tests and the design doc's captures draw. */
export declare function decodeRasterCells(cells: string): RasterCell[];
/**
 * Each token a Raster or a picture draws, as 0xRRGGBB. A Raster cell takes a 24-bit colour, not
 * a theme key, so these are mid values that read on a light and a dark background, the
 * Timeline's bar colours (T-2B.9) among them; `[theme]` sets any of them (rasterColorFor).
 */
export declare const RASTER_TOKEN_COLORS: Readonly<Partial<Record<Token, number>>>;
/** The colour of a cell past a bar's end. */
export declare const RASTER_TRACK_COLOR = 5789784;
/** `#rgb` or `#rrggbb` as 0xRRGGBB; undefined for anything else. */
export declare function hexColor(hex: string): number | undefined;
/** The 24-bit colour of `token`: its `[theme]` hex value when set, else RASTER_TOKEN_COLORS'. */
export declare function rasterColorFor(token: Token, overrides?: Readonly<Partial<Record<Token, string>>>): number;
