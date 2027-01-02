/** `wide` from 72 columns, `medium` from 48 to 71, `narrow` below 48 (the tiers T-2B.1 names). */
export type Tier = "wide" | "medium" | "narrow";
export declare const WIDE_COLUMNS = 72;
export declare const MEDIUM_COLUMNS = 48;
export declare function tierOf(columns: number): Tier;
/** A control's label in each tier: the full words, a short word, and the shortest form. */
export interface Labels {
    wide: string;
    medium: string;
    narrow: string;
}
/** The same label in every tier. */
export declare const labels: (wide: string, medium?: string, narrow?: string) => Labels;
/** Terminal columns a string takes: one a code point, as every label here is. */
export declare const textWidth: (text: string) => number;
/**
 * The clickable affordance (D-43, T-2C.14): the one-cell bracket pair every pressable element
 * draws around its button, at every tier, so a narrow surface never drops it.
 */
export declare const PRESS_OPEN = "[";
export declare const PRESS_CLOSE = "]";
export declare const PRESS_FRAME_COLUMNS = 2;
/**
 * The serialized characters one affordance frame adds to a drawn tree beside its button, of the
 * 100,000 a mod tree keeps: 283 measured with `claude plugin test` (2026-10-25) for a dimmed
 * button keyed `open:BU-mg2.3.10`, the frame's key repeating the button's, so 300 covers a key of
 * about 30 characters.
 */
export declare const PRESS_TREE_CHARS = 300;
/**
 * The spacing scale (D-43, T-2C.12): every gap, padding and margin the pane draws, in terminal
 * cells. `tight` sits between the parts of one thing (a label and its control, a card's lines),
 * `loose` between things (the toolbar's buttons, the Detail's columns).
 */
export declare const SPACE: {
    readonly none: 0;
    readonly tight: 1;
    readonly loose: 2;
};
/**
 * A framed section (T-2C.12): a one-cell border each side and `tight` padding inside it, the
 * columns it takes from the view, and its rows: the top border, its title and the bottom border.
 */
export declare const SECTION_COLUMNS: number;
export declare const SECTION_ROWS = 3;
/** A Board card's frame (T-2C.12): a one-cell border each side, no padding, so a card keeps its text. */
export declare const CARD_FRAME_COLUMNS = 2;
/**
 * The serialized characters a card's look (T-2C.12) adds to a drawn tree: its border style, its
 * accent, its hover style and its priority's own Text, 86 measured with `claude plugin test`
 * (2026-10-25) for the card `card:BU-2zw` (1,160 before, 1,246 after), so 100.
 */
export declare const CARD_FRAME_TREE_CHARS = 100;
/**
 * The columns a pressable element takes: Claude Code draws its plain `Button` `{hotkey}: {label}`
 * (or the label alone without a hotkey) and never shrinks it, inside the affordance's brackets,
 * so a row of them is as wide as its sum.
 */
export declare const buttonWidth: (label: string, hotkey?: string) => number;
/** Splits `items` into rows, in order, each no wider than `width` with `gap` between items. */
export declare function packRows<T extends {
    width: number;
}>(items: readonly T[], width: number, gap: number): T[][];
/**
 * Short height (T-1B.9): above the prompt, or under 12 rows, the pane drops its help and hint
 * lines first, so the tabs, the board's header and a card stay in view.
 */
export declare const SHORT_ROWS = 12;
export declare const isShort: (placement: string, bodyRows: number | undefined) => boolean;
/** The narrowest a board column group is drawn: a card's Move to and its status fit in it. */
export declare const MIN_GROUP_COLUMNS = 16;
/**
 * How the board's column groups sit at a width: as many to a row as keep each at least
 * MIN_GROUP_COLUMNS wide, one column of space between them, the rest below.
 */
export declare function groupLayout(width: number, groups: number): {
    perRow: number;
    groupWidth: number;
};
