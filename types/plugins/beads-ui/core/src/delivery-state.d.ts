export declare const DELIVERY_STATES: readonly ["queued", "waiting", "shown", "taken", "acted", "failed", "expired"];
export type DeliveryState = (typeof DELIVERY_STATES)[number];
/**
 * Where each state may go. A dispatch waits (automatic wakes off, a paused goal) only before it is
 * delivered; a turn-end pickup takes it with no shown receipt; once taken it can only be acted on
 * or fail. `acted`, `failed` and `expired` are final.
 */
export declare const DELIVERY_TRANSITIONS: Readonly<Record<DeliveryState, readonly DeliveryState[]>>;
export declare const isDeliveryState: (value: unknown) => value is DeliveryState;
export interface DeliveryTransition {
    to: DeliveryState;
    /** The record that proves the move: a queue receipt, a mail shown receipt, a bd comment. */
    source: string;
    at?: string;
    /** Why: a failure's reason, or what a dispatch waits on ("automatic wakes off"). */
    reason?: string;
}
export interface AppliedTransition extends DeliveryTransition {
    from: DeliveryState;
}
export interface RejectedTransition {
    from: DeliveryState;
    /** What was asked, as given; it need not be a state at all. */
    to: string;
    source: string;
    at?: string;
    problem: string;
}
export interface DeliveryMachine {
    state: DeliveryState;
    /** The record behind the current state. */
    source: string;
    reason?: string;
    history: AppliedTransition[];
    rejected: RejectedTransition[];
}
/** A dispatch's machine, at `queued` for a new one or at the state its stored record holds. */
export declare function deliveryMachine(state?: DeliveryState, source?: string): DeliveryMachine;
export declare const allowsTransition: (from: DeliveryState, to: DeliveryState) => boolean;
export declare const isFinalDelivery: (state: DeliveryState) => boolean;
/** `machine` after `transition`, or unchanged in state with the refusal appended to `rejected`. */
export declare function reduceDelivery(machine: DeliveryMachine, transition: {
    to: string;
    source: string;
    at?: string;
    reason?: string;
}): DeliveryMachine;
/** The delivery indicator's text: `acted on`, `waiting: automatic wakes off`, `failed: <why>`. */
export declare function deliveryLabel(machine: DeliveryMachine): string;
