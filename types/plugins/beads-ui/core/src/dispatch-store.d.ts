import { type DeliveryMachine, type DeliveryState } from "./delivery-state.js";
import type { RungAttempt, RungName } from "./dispatch-policy.js";
export declare const DISPATCH_KINDS: readonly ["prompt", "answer", "unblock", "handoff-request"];
export type DispatchKind = (typeof DISPATCH_KINDS)[number];
export interface DispatchTask {
    repo: string;
    id: string;
}
export interface DispatchTarget {
    session: string;
    host: string;
}
/** Envelope version 1: the Ed25519 signature over the record's signed fields (D-20). */
export interface DispatchEnvelope {
    version: 1;
    signing_key_id: string;
    /** base64url, unpadded, 64 bytes. */
    signature: string;
}
/** The fields the envelope signs, in the contract's names (Data Model → Envelope wire format). */
export interface SignedDispatchFields {
    /** A ULID, the idempotency key for every consumer. */
    id: string;
    task: DispatchTask;
    target: DispatchTarget;
    kind: DispatchKind;
    body_ref: string;
    /** `sha256:` and 64 lowercase hex characters of the exact body bytes. */
    body_digest: string;
    arm_goal: boolean;
    created_by: string;
    /** UTC RFC 3339 to the millisecond with a `Z` suffix. */
    created_at: string;
    expires_at: string;
    signing_key_id: string;
}
export interface DispatchRecord extends SignedDispatchFields {
    envelope: DispatchEnvelope;
}
/** The states a receiving session reports through the receiver API. */
export declare const RECEIPT_STATES: readonly ["taken", "acted", "failed"];
export type ReceiptState = (typeof RECEIPT_STATES)[number];
export interface ReceiptInput {
    state: ReceiptState;
    session: string;
    host: string;
    at: string;
    reason?: string;
}
/** Why a body was deleted: the dispatch was consumed (acted on or failed) or it expired. */
export type TombstoneCause = "acted" | "failed" | "expired";
/**
 * What the dispatch ladder records on a dispatch (T-W2.1, T-W2.3): a delivery move with the record
 * that proves it (a shown receipt, the wake policy, a hold and its release), each rung's attempt,
 * and a note such as the user clearing arm-goal. A hold is a wait the receiver API does not serve.
 */
export type LadderEntry = {
    op: "delivery";
    id: string;
    at: string;
    to: "shown" | "waiting" | "queued";
    source: string;
    reason?: string;
    /** A wait the ladder holds back from the receiver: a paused goal or the hourly cap. */
    hold?: boolean;
    /** When the hold ends on its own, when it is known. */
    until?: string;
} | {
    op: "rung";
    id: string;
    at: string;
    rung: RungName;
    outcome: "sent" | "failed" | "skipped";
    detail: string;
    /** On a sent carrier rung: every dispatch id that went out in the same event. */
    event?: string[];
} | {
    op: "note";
    id: string;
    at: string;
    source: string;
    text: string;
};
export declare const LADDER_OPS: readonly string[];
/** One appended entry after a dispatch's record; the store's log holds nothing else about it. */
export type DispatchEntry = ({
    op: "receipt";
    id: string;
} & ReceiptInput) | {
    op: "expired";
    id: string;
    at: string;
} | {
    op: "tombstone";
    id: string;
    at: string;
    cause: TombstoneCause;
} | LadderEntry;
export interface Tombstone {
    at: string;
    cause: TombstoneCause;
}
/** A dispatch as the store holds it: the record, its delivery state and its receipts. */
export interface StoredDispatch {
    record: DispatchRecord;
    state: DeliveryState;
    machine: DeliveryMachine;
    receipts: (ReceiptInput & {
        source: string;
    })[];
    /** Each ladder rung tried, in order. */
    rungs: RungAttempt[];
    notes: {
        at: string;
        source: string;
        text: string;
    }[];
    /** Present while the ladder holds the dispatch back: the receiver API does not serve it. */
    hold?: {
        reason: string;
        source: string;
        until?: string;
    };
    /** Present once the body is deleted; the record and its receipts stay. */
    tombstone?: Tombstone;
}
export type ReceiptRefusal = {
    ok: false;
    problem: "unknown-dispatch" | "wrong-target" | "rejected";
    detail: string;
};
export type ReceiptResult = {
    ok: true;
    dispatch: StoredDispatch;
} | ReceiptRefusal;
export type AnnotateResult = {
    ok: true;
    dispatch: StoredDispatch;
} | {
    ok: false;
    problem: "unknown-dispatch" | "rejected";
    detail: string;
};
export interface CreateResult {
    /** False when a record with this id was already stored; the store keeps that one. */
    created: boolean;
    dispatch: StoredDispatch;
}
/**
 * Both implementations: `queue` writes to the work queue's prompt store where `queue.url` is set,
 * `local` to an append-only file otherwise (D-14). A write the store cannot make throws
 * `DispatchStoreError` and leaves no record, so nothing is reported as queued that is not stored.
 */
export interface DispatchStore {
    readonly kind: "queue" | "local";
    create(record: DispatchRecord, body: Uint8Array): Promise<CreateResult>;
    get(id: string): Promise<StoredDispatch | undefined>;
    /** The body bytes, or undefined once the dispatch is tombstoned or for an unknown id. */
    body(id: string): Promise<Uint8Array | undefined>;
    /** Every dispatch to `target` not yet acted on, failed or expired, oldest first. */
    outstanding(target: DispatchTarget): Promise<StoredDispatch[]>;
    receipt(id: string, receipt: ReceiptInput): Promise<ReceiptResult>;
    /** Appends one ladder entry, refused when it is a delivery move the dispatch's state forbids. */
    annotate(id: string, entry: LadderEntry): Promise<AnnotateResult>;
    /** Expires every open dispatch whose `expires_at` is at or before `now`; returns their ids. */
    expire(now: string): Promise<string[]>;
    /** Drops the bytes of every tombstoned body and of any body no record holds. */
    compact(): Promise<void>;
    /** Copies what a backup may hold into `destination`, never a body; returns the files written. */
    backup(destination: string): Promise<string[]>;
}
/** A write the store could not make, with the reason the server shows. */
export declare class DispatchStoreError extends Error {
    name: string;
}
/** The source a receipt's state is proved by, as the delivery machine records it. */
export declare const receiptSource: (receipt: ReceiptInput) => string;
/** A record and its entries, in append order, as the stored dispatch every reader sees. */
export declare function foldDispatch(record: DispatchRecord, entries: readonly DispatchEntry[]): StoredDispatch;
/** What appending a ladder entry would do: the entry, or why a delivery move is refused. */
export declare function planAnnotate(record: DispatchRecord, entries: readonly DispatchEntry[], entry: LadderEntry): {
    ok: true;
    entries: DispatchEntry[];
} | {
    ok: false;
    problem: "rejected";
    detail: string;
};
/** True while the ladder holds a dispatch back from its receiver (a paused goal, the hourly cap). */
export declare const isHeld: (dispatch: StoredDispatch) => boolean;
/**
 * What appending `receipt` to a dispatch would do: the entries to append (the receipt, then a
 * tombstone when it ends the dispatch), or why it is refused. A receipt is recorded only for the
 * dispatch's own target (T-W0.3) and only as a move the delivery machine allows.
 */
export declare function planReceipt(record: DispatchRecord, entries: readonly DispatchEntry[], receipt: ReceiptInput): {
    ok: true;
    entries: DispatchEntry[];
} | ReceiptRefusal;
/** The entries that expire a dispatch at `now`, or none when it is not due or is already final. */
export declare function planExpiry(record: DispatchRecord, entries: readonly DispatchEntry[], now: string): DispatchEntry[];
/** True while a dispatch still waits on its target: not final and its body not deleted. */
export declare const isOutstanding: (dispatch: StoredDispatch) => boolean;
