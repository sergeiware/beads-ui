/**
 * Edits that publish themselves (D-33, T-2B.6). After a write and a quiet period with no other,
 * the mod runs the configured `sync.command` once for the store written. A failure goes to the
 * session as a turn built from a fixed template. This module holds the state and the text; the
 * hooks hold the timers, run the command and send what it returns.
 */
/** The argument in `sync.command` replaced by the written store's directory. */
export declare const STORE_TOKEN = "{store}";
export declare const DEFAULT_QUIET_SECONDS = 10;
export declare const DEFAULT_SYNC_TIMEOUT_SECONDS = 300;
/** `$.process.run` allows a child at most 10 minutes. */
export declare const MAX_SYNC_TIMEOUT_SECONDS = 600;
/** The same store, step and exit code within this window submit one turn, not two. */
export declare const DEDUPE_WINDOW_MS = 600000;
/** A refused or dropped submit is sent again from `turn.complete` at most this many times. */
export declare const MAX_SUBMIT_RETRIES = 3;
/** The tool's output the session text carries, at most. */
export declare const DETAIL_MAX_CHARS = 500;
/** What `beads-ui.toml`'s `[sync]` table sets; no command means no publishing at all. */
export interface SyncSettings {
    command: readonly string[];
    quietSeconds: number;
    timeoutSeconds: number;
}
/**
 * The step a failed publish stopped at, from the publish tool's exit code: 2 not verified, 3
 * refused, 4 pull failed, 5 conflict aborted, 6 push failed. Any other code, and a command that
 * could not start or ran out of time, is `other`.
 */
export type SyncStep = "verify" | "refused" | "pull" | "conflict" | "push" | "other";
export declare const SYNC_STEPS: Readonly<Record<number, SyncStep>>;
export declare const SYNC_STEP_TEXT: Readonly<Record<SyncStep, string>>;
export declare const stepOf: (exitCode: number | null) => SyncStep;
/** `sync.command` with `{store}` replaced by `store` wherever it appears in an argument. */
export declare const syncArgv: (command: readonly string[], store: string) => string[];
/** The command's program name alone: the last path part of its first argument. */
export declare const programName: (command: readonly string[]) => string;
/** A publish that did not exit 0. `exitCode` is null when the command could not start or ran out of time. */
export interface SyncFailure {
    store: string;
    program: string;
    exitCode: number | null;
    step: SyncStep;
    /** What the command printed, or why it could not run; untrusted. */
    detail: string;
}
/** What one run of the command came to: its exit and output, or why it did not run. */
export type SyncRun = {
    exitCode: number;
    stdout: string;
    stderr: string;
} | {
    error: string;
};
/** A run's failure, or undefined when it exited 0. */
export declare function failureOf(store: string, command: readonly string[], run: SyncRun): SyncFailure | undefined;
/** The dedupe key: the store, the step and the exit code. */
export declare const dedupeKey: (failure: SyncFailure) => string;
/** The detail as the template carries it: no escapes or control characters, cut to 500 characters. */
export declare function cleanDetail(detail: string): {
    text: string;
    cut: boolean;
};
/**
 * Text the template carries outside the fence, the store path and the program name: no escape
 * sequence and no control character, so it cannot start a line of its own in the session's turn.
 */
export declare const inlineText: (text: string) => string;
/** A fence longer than any run of backticks in `text`, so the text cannot close it. */
export declare function fenceFor(text: string): string;
/**
 * The turn a failure starts in the session: the program's name (never its arguments), the exit
 * code, the step, and the tool's output cut to 500 characters inside a fence marked as untrusted
 * output, then what the session is asked to do.
 */
export declare function sessionText(failure: SyncFailure): string;
/** The terminal notification a failure sends. */
export declare const notifyText: (failure: SyncFailure) => string;
/** The notice a publish that exited 0 shows. */
export declare const syncedText: (store: string) => string;
/** A turn the session has not taken yet. */
export interface PendingSubmit {
    key: string;
    store: string;
    text: string;
    /** How many times it was sent again from `turn.complete`. */
    retries: number;
}
/** What a finished publish asks the hooks to do. */
export type Finished = {
    kind: "synced";
    text: string;
} | {
    kind: "failed";
    failure: SyncFailure;
    notify: string;
    submit: PendingSubmit | undefined;
};
/** What a submit's answer comes to. */
export type SubmitAnswer = "taken" | "retry" | "given-up";
/**
 * One session's publishing state: per store, the unpublished writes and the quiet period; one
 * publish in flight at a time; the failures it submitted, for the dedupe window; and the submits
 * the session refused or dropped, to send again from `turn.complete`.
 */
export declare class SyncState {
    private readonly stores;
    private inFlight;
    private readonly submitted;
    private pending;
    private of;
    /** A write to `store`: one more unpublished, and a new quiet period. Returns when it ends. */
    wrote(store: string, now: number, quietMs: number): number;
    /**
     * The store to publish now, marked in flight: the one whose quiet period ended first, while no
     * other publish runs. Undefined when none is due or one is running.
     */
    next(now: number): string | undefined;
    get running(): string | undefined;
    /** The command was unset before the store's publish ran: nothing is owed or shown for it. */
    forget(store: string): void;
    /** The publish in flight ended, with `failure` undefined when it exited 0. */
    finished(store: string, failure: SyncFailure | undefined, now: number): Finished;
    /**
     * What the session answered a submit: taken, or refused or dropped. A refused one waits for
     * the next `turn.complete`; after MAX_SUBMIT_RETRIES retries it is given up, and its store
     * shows the failure until its next publish succeeds.
     */
    answered(key: string, dropped: boolean): SubmitAnswer;
    /** At `turn.complete`: the refused submits to send again, each counted as one retry. */
    retries(): PendingSubmit[];
    /** Each store with writes not yet published, or whose failure was given up on (D-36's rows). */
    get pendingStores(): {
        store: string;
        unpublished: number;
        failed: boolean;
    }[];
    /** Every store's writes since its last successful publish. */
    get unpublished(): number;
    /** True while a store's failure was given up on and it has not published since. */
    get failed(): boolean;
}
