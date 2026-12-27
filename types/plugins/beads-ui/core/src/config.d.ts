import { type IdPolicy } from "./mint.js";
import type { Result } from "./model.js";
import { type SyncSettings } from "./sync.js";
import { type Token } from "./tokens.js";
import { type BandLevel, type BandPart, type BandSettings } from "./views/band.js";
import { type PanelSettings } from "./views/panel.js";
import { type SurfaceSetting } from "./views/surfaces.js";
/** The settings the mod reads from `beads-ui.toml` (design, Configuration), at call time. */
export interface BeadsUiConfig {
    closeReasonClasses: readonly string[];
    idPolicy: IdPolicy;
    refreshSeconds: number;
    /**
     * The longest the pane waits between its own reads of the store while a live host refresher
     * cannot serve it: the spacing doubles from `refreshSeconds` up to this.
     */
    backoffMaxSeconds: number;
    softWipLimit: Readonly<Record<string, number>>;
}
export declare const CONFIG_FILE_NAME = "beads-ui.toml";
/** The band and the pane refresh at most this often (T-1.6), whatever the file says. */
export declare const MIN_REFRESH_SECONDS = 10;
export declare const DEFAULT_CONFIG: BeadsUiConfig;
export type TomlValue = string | number | boolean | string[] | TomlTable;
export interface TomlTable {
    [key: string]: TomlValue;
}
export interface TomlError {
    kind: "toml-error";
    line: number;
    message: string;
}
/**
 * The TOML subset `beads-ui.toml` uses: `[table]` and `[dotted.table]` headers, `key = value`
 * with bare keys or quoted keys without escapes, basic and literal strings, integers, floats, booleans,
 * one-line arrays of strings, and flat inline tables.
 * Anything else is an error naming the line, never a guess.
 */
export declare function parseToml(text: string): Result<TomlTable, TomlError>;
/**
 * The user's `beads-ui.toml`: `$XDG_CONFIG_HOME/beads-ui/beads-ui.toml`, else
 * `$HOME/.config/beads-ui/beads-ui.toml`; undefined with neither. `[sync]` is read from this
 * file alone, so a repository's own file can never name a command the mod runs.
 */
export declare function userConfigPath(env: {
    xdgConfigHome?: string | undefined;
    home?: string | undefined;
}): string | undefined;
/**
 * Where the mod looks for `beads-ui.toml`, in order; the first file that exists is used. The
 * repository root first, then the user's file (userConfigPath).
 */
export declare function configCandidates(repoRoot: string, env: {
    xdgConfigHome?: string | undefined;
    home?: string | undefined;
}): string[];
export interface ResolvedConfig {
    config: BeadsUiConfig;
    /** One line per setting the file got wrong; the default stands for each. */
    problems: string[];
}
/**
 * The settings for the store at `storePath`: `[stores.<name>]` whose `path` is that store, else
 * `[stores.default]`, then `[views]`. No file (`text` undefined) gives the defaults.
 */
export declare function resolveConfig(text: string | undefined, storePath: string): ResolvedConfig;
/**
 * `views.rank`'s default per surface (D-6, web app D-21): on in the web app, so cards can be
 * rearranged as shipped; the mod keeps sort-only views. The key turns it off for one store.
 */
export declare const WEB_RANK_DEFAULT = true;
export interface ResolvedRank {
    rank: boolean;
    problems: string[];
}
/**
 * `[views] rank`, read at call time, else the surface's default. A value that is not true or
 * false keeps the default with one line saying so; a file that does not parse is resolveConfig's
 * to report.
 */
export declare function resolveRank(text: string | undefined, surfaceDefault: boolean): ResolvedRank;
/** The `beads-ui.toml` table of the web server's own settings. */
export declare const WEB_TABLE = "web";
export interface ResolvedWeb {
    /** As written: the server, not the parser, decides which address it accepts. */
    host?: string;
    port?: number;
    /**
     * The path the app is mounted under, such as `/beads/` behind app-portal: always with a leading
     * and a trailing slash. Unset is `/`.
     */
    basePath?: string;
    problems: string[];
}
/** A base path as `/a/b/`, or undefined when it is not one: segments of letters, digits, `.`, `_`, `-`. */
export declare function normalizeBasePath(value: string): string | undefined;
/**
 * `[web] host`, `[web] port` and `[web] base_path`, read when the server starts. A wrong value is
 * left unset.
 */
export declare function resolveWeb(text: string | undefined): ResolvedWeb;
/** The `beads-ui.toml` table of the work-queue adapter (D-11, T-3.4). */
export declare const QUEUE_TABLE = "queue";
export interface ResolvedQueue {
    /** The queue's base URL, without a trailing slash; unset turns the adapter off. */
    url?: string;
    /** The repository name the queue keys this store by; the store's directory name when unset. */
    repo?: string;
    problems: string[];
}
/**
 * `[queue] url` and `[queue] repo`, read at call time. An empty url, the default, turns the
 * adapter off; one that is not an http or https URL also leaves it off and says so.
 */
export declare function resolveQueue(text: string | undefined): ResolvedQueue;
/** The `beads-ui.toml` table of Analytics' settings (T-3.3). */
export declare const ANALYTICS_TABLE = "analytics";
export interface ResolvedAnalytics {
    /** The Claude Code cost export to read, an OTLP JSON Lines file; unset shows no cost. */
    costExport?: string;
    problems: string[];
}
/** `[analytics] cost_export`, read at call time. */
export declare function resolveAnalytics(text: string | undefined): ResolvedAnalytics;
/** The `beads-ui.toml` table of the band's settings (T-1B.5, T-1B.11). */
export declare const BAND_TABLE = "band";
export interface ResolvedBand {
    settings: BandSettings;
    /** One line per band setting the file got wrong; the default stands for each. */
    problems: string[];
}
/**
 * The band's settings from `[band]`: `done_window`, `parts`, `debug`, `rows` and `level`, read at
 * call time.
 */
export declare function resolveBand(text: string | undefined): ResolvedBand;
/** The band settings the pane changed, kept in `$.store` until Save to file writes them. */
export interface BandOverrides {
    doneWindow?: string;
    parts?: BandPart[];
    debug?: boolean;
    rows?: number;
    level?: BandLevel;
}
/** Reads the pane's stored band settings, dropping anything malformed. */
export declare function bandOverridesOf(value: unknown): BandOverrides;
export declare const withOverrides: (settings: BandSettings, overrides: BandOverrides) => BandSettings;
/** `text` with its `[band]` table replaced by `settings`, every other line kept as written. */
export declare function withBandTable(text: string | undefined, settings: BandSettings): string;
/** The `beads-ui.toml` table of the task panel's settings (T-2B.2, T-2B.8). */
export declare const PANEL_TABLE = "panel";
export interface ResolvedPanel {
    settings: PanelSettings;
    /** One line per panel setting the file got wrong; the default stands for each. */
    problems: string[];
}
/**
 * The task panel's settings from `[panel]`: `shown`, `collapse`, `mode` and `open_at_start`,
 * read at call time.
 */
export declare function resolvePanel(text: string | undefined): ResolvedPanel;
/** `text` with its `[panel]` table replaced by `settings`, every other line kept as written. */
export declare function withPanelTable(text: string | undefined, settings: PanelSettings): string;
/** The `beads-ui.toml` table naming the surfaces each view draws on (D-35, T-2C.1). */
export declare const SURFACES_TABLE = "surfaces";
export interface ResolvedSurfaces {
    /** One setting per view the table names; a view it does not name draws on both. */
    settings: Record<string, SurfaceSetting>;
    /** One line per entry the file got wrong; that view draws on both. */
    problems: string[];
}
/**
 * `[surfaces]`, read at call time: one key per view id, `both`, `band` or `pane`. A key naming
 * no view the registry holds is kept, so a view registered later reads it too.
 */
export declare function resolveSurfaces(text: string | undefined): ResolvedSurfaces;
/**
 * `text` with its `[surfaces]` table replaced by `settings`, every other line kept as written;
 * with no setting and no table in the file, `text` as it was.
 */
export declare function withSurfacesTable(text: string, settings: Readonly<Record<string, SurfaceSetting>>): string;
/** The `beads-ui.toml` table of hex colours, one key per token (D-43, T-2C.9). */
export declare const THEME_TABLE = "theme";
export interface ResolvedTheme {
    /** The hex value of each token the table sets; every other token keeps its theme key. */
    overrides: Partial<Record<Token, string>>;
    /** One line per key the file got wrong, naming it; that token keeps its theme key. */
    problems: string[];
}
/**
 * `[theme]`, read at call time: `"<token>" = "#rrggbb"` (or `#rgb`) for any D-19 token. A key
 * naming no token, or a value that is not a hex colour, is ignored with one line naming the key.
 */
export declare function resolveTheme(text: string | undefined): ResolvedTheme;
/** The `beads-ui.toml` table of the row indicators and the glyphs' form (D-41, T-2C.10). */
export declare const INDICATORS_TABLE = "indicators";
export interface ResolvedGlyphs {
    /** True: every table glyph draws its ASCII form (glyphs.ts). */
    ascii: boolean;
    /** One switch per indicator the table sets; an indicator it does not set is on (D-41). */
    switches: Record<string, boolean>;
    problems: string[];
}
/**
 * `[indicators]`, read at call time: `ascii`, true to draw every glyph of the table in its ASCII
 * form, and one boolean per indicator of the registry (D-41), each on unless set to false. A key
 * naming no indicator yet is kept, so an indicator registered later reads it too.
 */
export declare function resolveGlyphs(text: string | undefined): ResolvedGlyphs;
/**
 * `text` with its `[indicators]` table replaced by `ascii` and `switches`, every other line kept
 * as written.
 */
export declare function withIndicatorsTable(text: string | undefined, ascii: boolean, switches: Readonly<Record<string, boolean>>): string;
/** The `beads-ui.toml` table of the publish run after an edit (D-33, T-2B.6). */
export declare const SYNC_TABLE = "sync";
export interface ResolvedSync {
    /** Undefined when `sync.command` is unset or empty: nothing publishes. */
    settings: SyncSettings | undefined;
    /** One line per sync setting the file got wrong. */
    problems: string[];
}
/**
 * The publish settings from `[sync]`, read at call time: `command`, an argument list whose
 * `{store}` is the written store's directory; `quiet_seconds` (default 10), the quiet after the
 * last write; `timeout_seconds` (default 300, at most 600). An unset or empty command, or one
 * that is not a list of strings, publishes nothing.
 */
export declare function resolveSync(text: string | undefined): ResolvedSync;
/** The `beads-ui.toml` table naming the held store's command (D-37, T-2C.5). */
export declare const REVIEW_TABLE = "review";
export interface ResolvedReview {
    /** Undefined when `review.command` is unset or empty: no held items are read or shown. */
    command: string[] | undefined;
    /** One line per review setting the file got wrong. */
    problems: string[];
}
/**
 * `[review] command` from the user's own `beads-ui.toml`, read at call time: an argument list that
 * runs the held store's tool (on the fleet, `held_cli.py`), whose `review`, `show` and `answer`
 * verbs the mod and the host refresher run with no shell. Unset, empty or not a list of strings,
 * nothing is read.
 */
export declare function resolveReview(text: string | undefined): ResolvedReview;
