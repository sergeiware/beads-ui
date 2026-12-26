import type { BdArgv, Status } from "../model.js";
/** The status `bd close` writes. */
export declare const CLOSED_STATUS = "closed";
/**
 * The first rung of the D-13 ladder: a close is undone by writing back the status the issue had,
 * through the same guarded write a move uses, so an issue someone changed meanwhile is left alone
 * (bd exits 13).
 */
export interface UndoClose {
    id: string;
    /** The display id, else the hash id. */
    label: string;
    previous: string;
    closed: string;
}
/** The undo for a close, or undefined when the issue was already in that status. */
export declare function undoClose(input: UndoClose): UndoClose | undefined;
/**
 * The undo a Move to leaves: present when the move took the issue from a status outside the
 * `done` category into one inside it.
 */
export declare function undoForMove(statuses: readonly Status[], move: {
    id: string;
    label: string;
    from: string;
    to: string;
}): UndoClose | undefined;
/** `bd update <id> --status <previous> --if-status <closed>`. */
export declare function undoArgv(undo: UndoClose): BdArgv;
export interface UndoView {
    line: string;
    label: string;
    hotkey: string;
}
export declare function undoView(undo: UndoClose, width: number): UndoView;
