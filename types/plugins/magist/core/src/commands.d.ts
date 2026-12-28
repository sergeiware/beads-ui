/** Where a command is reachable: the whole pane, the focused card, or the delete confirmation. */
export type CommandScope = "pane" | "card" | "confirm";
/**
 * How the keyboard reaches a command. `hotkey` is a mod `Button` hotkey (one digit or one
 * lowercase letter); `input` is a control the user focuses and types into, because `/` is not a
 * valid hotkey; `escape` is the pane's `closeOnEscape`.
 */
export type KeyBinding = {
    kind: "hotkey";
    key: string;
} | {
    kind: "input";
    hint: string;
} | {
    kind: "escape";
};
export interface Command {
    id: string;
    label: string;
    scope: CommandScope;
    /** The keyboard path; every MVP action has one (product-level AC). */
    binding: KeyBinding;
    /** The footer hint text, as the Mockups section shows it. */
    hint: string;
}
/** Every user action in the MVP, as data. */
export declare const COMMANDS: readonly Command[];
/** The command a hotkey runs in a scope, or undefined when the key is unbound there. */
export declare function commandForKey(key: string, scope: CommandScope): Command | undefined;
export declare function commandById(id: string): Command | undefined;
/** Footer hints for a scope, in catalog order. */
export declare function footerHints(scope: CommandScope): string[];
