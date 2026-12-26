import type { Result } from "./model.js";
/** The payload version this reads; any other is refused. */
export declare const OPTIONS_VERSION = 1;
/**
 * The item kinds the command prints (`held_cli.py`'s OPTIONS_KINDS, and `other` for every other
 * held kind, so an open question arrives as `other`).
 */
export declare const OPTIONS_ITEM_KINDS: readonly ["decision", "blocker", "other"];
export type OptionsItemKind = (typeof OPTIONS_ITEM_KINDS)[number];
/**
 * The parts an item's `error.field` can name: `format_decision.decision_options` raises the first
 * five, the command adds `item` for a file it cannot read.
 */
export declare const OPTIONS_ERROR_FIELDS: readonly ["frontmatter", "block", "heading", "options", "recommended", "item"];
/** Options past the ninth have no number key. */
export declare const MAX_NUMBER_KEYS = 9;
export interface OptionChoice {
    /** The option's letter, as the answer names it. */
    key: string;
    label: string;
    /** Its number key, 1 for the first option; absent past the ninth. */
    number?: number;
    recommended: boolean;
}
export interface OptionCard {
    /** The decision's id, `D-3`. */
    id: string;
    title: string;
    options: OptionChoice[];
    /** The recommended option's key, or null when the decision recommends none. */
    recommended: string | null;
    /** The id of the decision's heading in the item, for a link to its body. */
    anchor: string;
}
export interface OptionsError {
    /** The part at fault: a path into the output such as `items[0].decisions[1].recommended`. */
    field: string;
    problem: string;
}
export interface ItemOptions {
    /** The item's path, exactly as the review command prints it. */
    item: string;
    kind: OptionsItemKind;
    /** Empty when the item has no decision, and whenever `error` is set. */
    cards: OptionCard[];
    error?: OptionsError;
}
export interface DecisionOptionsOutput {
    version: typeof OPTIONS_VERSION;
    items: ItemOptions[];
}
/**
 * The command's stdout as option cards. Output that is not the payload at all (not JSON, another
 * version, no item list, an item with no path) is an error and no item; a fault inside one item's
 * decisions leaves that item with no card and its own error, and every other item stands.
 */
export declare function parseDecisionOptions(stdout: string): Result<DecisionOptionsOutput, OptionsError>;
export declare const optionsForItem: (output: DecisionOptionsOutput, path: string) => ItemOptions | undefined;
/**
 * How a held item's detail draws: option cards when its options parsed, its Markdown body with a
 * typed answer only when the command was unavailable, printed no options or reported an error.
 */
export declare const optionCardMode: (item: ItemOptions | undefined) => "cards" | "markdown";
/**
 * The option one key chooses on a shown card: a number key picks that option, Enter the
 * recommended one. Inside a text field neither chooses anything, so the key types.
 */
export declare function optionForKey(card: OptionCard, key: string, inTextField?: boolean): OptionChoice | undefined;
