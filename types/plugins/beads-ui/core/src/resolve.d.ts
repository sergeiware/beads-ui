import type { Result } from "./model.js";
import type { BandStore } from "./views/band.js";
/**
 * The `beads-ui.toml` table that maps a directory's name to the directory of the repository whose
 * store a session there reads (D-24): `bms-semantic-knowledge-graph = "~/projects/sw-bms-workspace"`.
 */
export declare const DIRECTORY_STORES_TABLE = "directory_stores";
/** Where a session's store came from, in the order D-24 tries them. */
export type StoreSource = "mapping" | "directory" | "prefix";
export type StoreResolution = {
    ok: true;
    /** The directory bd runs in. */
    path: string;
    /** The store's prefix, when the inventory or the session name gives one. */
    prefix?: string;
    via: StoreSource;
} | {
    ok: false;
    /** One line for each place the resolution looked, and what it found there. */
    tried: string[];
    /** How to point the session at its store. */
    fix: string[];
};
/** What the resolution reads: each fact is gathered by the caller, so this stays pure. */
export interface StoreFacts {
    cwd: string;
    /** The config file the mapping was read from, if any, and every file looked for. */
    config: {
        path: string | undefined;
        text: string | undefined;
        checked: readonly string[];
    };
    /** The file a fix should go in: the user's own config file. */
    fixFile: string;
    home: string | undefined;
    /** Whether bd finds a store in `cwd` (`bd where`); undefined when bd did not say. */
    cwdHasStore: boolean | undefined;
    /** The prefix bd names for the store in `cwd`: a linked worktree shares its main tree's. */
    cwdPrefix?: string | undefined;
    session: string | undefined;
    inventory: Result<BandStore[], string>;
    inventoryPath: string | undefined;
}
/**
 * The store prefix a fleet session name implies: the name less its `-<host>-<N>` or
 * `-<host>-firstmate-<N>` tail, upper-cased, hyphens turned to underscores. `qa-vm-3` gives
 * `QA`, `ops-vm-firstmate-1` gives `OPS`, `ai-cli-vm-1` gives `AI_CLI`.
 */
export declare function sessionPrefix(session: string): string | undefined;
/** What `bd where --json` said of a directory: whether it has a store, and the store's prefix. */
export interface BdWhere {
    hasStore: boolean;
    /** The database's prefix, its identity on the shared server; an older bd names none. */
    prefix?: string;
}
/**
 * What `bd where --json` found: a store on exit 0 with a `path`, with its `prefix` when bd names
 * one; no store on its `no_beads_directory` answer; undefined for anything else (a timeout,
 * another error).
 */
export declare function parseBdWhere(exitCode: number | null, stdout: string): BdWhere | undefined;
/**
 * The `[directory_stores]` entries of a config file: each value a store directory, `~/` taken
 * from `home`. A value that is not an absolute path is a problem line, never a guess.
 */
export declare function directoryStores(text: string | undefined, home: string | undefined): {
    stores: Record<string, string>;
    problems: string[];
};
/**
 * The store a session reads (D-24): a `[directory_stores]` entry for the session directory's
 * name or a directory above it, then the session directory's own store, then the inventory's
 * store whose prefix the session name implies. When none applies, the lines say what was tried
 * and how to add a mapping.
 */
export declare function resolveStore(facts: StoreFacts): StoreResolution;
/** How the pane's header names a resolved store: `KG (sw-bms-workspace)`, or the directory alone. */
export declare function storeLabel(resolution: StoreResolution): string;
