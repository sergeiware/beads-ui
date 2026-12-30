import type { Result } from "./model.js";
/** A key press as the surface reads it from its keyboard event. */
export interface KeyPress {
    key: string;
    ctrlKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
}
/** A command's default key, as a chord: `j`, `?`, `Enter`, `Shift+Enter`, `Mod+k`. */
export interface Shortcut {
    command: string;
    label: string;
    key: string;
}
/** What the user's setting stores: the single-key switch and each remapped command's key. */
export interface KeymapSettings {
    singleKey: boolean;
    /** A command's key in place of its default; "" leaves it with no key. */
    remaps: Readonly<Record<string, string>>;
}
/** D-12 (a): single-key shortcuts are on until the user turns them off. */
export declare const DEFAULT_KEYMAP_SETTINGS: KeymapSettings;
/** The defaults the Review view needs first; each view adds its own commands to this list. */
export declare const DEFAULT_SHORTCUTS: readonly Shortcut[];
export interface KeymapBinding {
    command: string;
    label: string;
    /** The canonical chord, or undefined when the command has no key. */
    key?: string;
}
export interface Keymap {
    shortcuts: readonly Shortcut[];
    settings: KeymapSettings;
    bindings: KeymapBinding[];
}
export type KeymapError = {
    kind: "conflict";
    key: string;
    commands: [string, string];
    message: string;
} | {
    kind: "unknown-command";
    command: string;
    message: string;
} | {
    kind: "bad-key";
    key: string;
    message: string;
};
/** The chord `text` names, in its one spelling (`ctrl+K` is `Ctrl+K`), or why it names none. */
export declare function parseChord(text: string): Result<string, KeymapError>;
/** The press's chord in parseChord's spelling. */
export declare const chordOf: (press: KeyPress) => string;
/**
 * The key map from the commands' defaults and the user's settings. Refuses a remap of a command
 * not in `shortcuts`, a key that does not parse, and any key two commands would share, naming both.
 */
export declare function buildKeymap(shortcuts: readonly Shortcut[], settings?: KeymapSettings): Result<Keymap, KeymapError>;
/**
 * `keymap` with `command` on `key` ("" for no key). Refuses a key another command holds, naming
 * `command` first and the holder second, and leaves `keymap` as it was.
 */
export declare function remapKey(keymap: Keymap, command: string, key: string): Result<Keymap, KeymapError>;
/** `keymap` with single-key shortcuts turned on or off; remaps are kept either way. */
export declare function setSingleKeys(keymap: Keymap, on: boolean): Keymap;
/**
 * The command a press runs, or undefined. Single-key shortcuts run only while the setting is on;
 * in a text field only a Ctrl, Alt or Meta chord runs, so typed characters, Enter and Escape reach
 * the field.
 */
export declare function commandForPress(keymap: Keymap, press: KeyPress, context?: {
    inTextField?: boolean;
}): string | undefined;
