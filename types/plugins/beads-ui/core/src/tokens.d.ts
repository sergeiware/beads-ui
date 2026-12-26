import type { Priority, StatusCategory } from "./model.js";
/** One semantic token set (D-19); each surface maps the names to its own colour system. */
export declare const TOKENS: readonly ["status.active", "status.wip", "status.frozen", "status.done", "priority.p0", "priority.p1", "priority.p2", "priority.p3", "priority.p4", "surface.card", "surface.focus", "surface.header", "surface.hover", "text.default", "text.dim", "accent", "success", "warning", "error", "conflict", "control"];
export type Token = (typeof TOKENS)[number];
/** A mod `Text` colour: a Claude Code theme key, which follows the person's light or dark theme. */
export type TerminalColor = {
    kind: "theme";
    key: string;
};
/**
 * The terminal map (D-19, D-43). Theme keys are names in Claude Code's theme objects, read from
 * the 2.1.306 binary on 2026-10-21 (text, inactive, subtle, suggestion, success, error, warning,
 * claude, permission, promptBorder) and `merged` from the 2.1.310 binary on 2026-10-25; they
 * follow the user's light or dark theme. `control` colours the bracket every pressable element
 * draws (T-2C.14), on the accent's key. `surface.header` fills the pane's header bar and
 * `surface.hover` a pressable row under the pointer (T-2C.12), on the keys Claude Code fills its
 * own message rows and their hover with, read from the 2.1.310 binary on 2026-10-25. `[theme]`
 * sets any token to a hex value (resolveTheme).
 */
export declare const TERMINAL_THEME: Readonly<Record<Token, TerminalColor>>;
export declare function statusToken(category: StatusCategory): Token;
export declare function priorityToken(priority: Priority): Token;
export declare const isToken: (name: string) => name is Token;
/** Looks a token up by name, as read from a theme preset; undefined when the name is not a token. */
export declare function terminalColor(name: string): TerminalColor | undefined;
/** Hex values `[theme]` sets, one per token it names. */
export type ThemeOverrides = Readonly<Partial<Record<Token, string>>>;
/** The colour a surface draws for `token`: its `[theme]` hex value when set, else its theme key. */
export declare const colorFor: (token: Token, overrides?: ThemeOverrides) => string;
