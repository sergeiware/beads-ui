import type { Issue, Priority } from "./model.js";
/** The metadata key holding an issue's curation block, and the label a flagged issue carries. */
export declare const CURATION_KEY = "curation";
export declare const CURATION_LABEL = "curation:review";
export declare const CURATION_SCHEMA = "curation/1";
/** Who a decision made on the page is recorded as. */
export declare const CURATION_OWNER = "human:owner";
export declare const CURATION_HISTORY_LIMIT = 20;
export declare const CURATION_NOTE_LIMIT = 500;
declare const FINDING_KINDS: readonly ["exact_url_duplicate", "exact_content_duplicate", "near_duplicate", "suggested_relates_to", "suggested_parent", "missing_sections"];
export type CurationFindingKind = (typeof FINDING_KINDS)[number];
declare const PROPOSAL_KINDS: readonly ["relates_to", "parent", "content", "status", "close", "priority"];
export type CurationProposalKind = (typeof PROPOSAL_KINDS)[number];
declare const PROPOSAL_STATES: readonly ["open", "approved", "rejected"];
export type CurationProposalState = (typeof PROPOSAL_STATES)[number];
/** Another issue, as the block names it: `store` is the writer's own name for the store. */
export interface CurationTarget {
    store: string;
    key: string;
}
/** The rows keep the block's own field names, so a rewritten block is the one that was read. */
export interface CurationFinding {
    kind: CurationFindingKind;
    target: CurationTarget | null;
    score: number | null;
    detail: string;
}
export interface CurationProposal {
    id: string;
    kind: CurationProposalKind;
    target: CurationTarget;
    payload: Record<string, unknown>;
    rationale: string;
    proposed_by: string;
    proposed_at: string;
    state: CurationProposalState;
    /** Set on a suggestion from a file, which is not in the store until it is decided. */
    assessed?: CurationAssessment;
}
/** What the tool that wrote a suggestion file said of one suggestion. */
export interface CurationAssessment {
    /** Whether the task changed after it was assessed. */
    changed: boolean;
    reasons: string[];
    sources: string[];
}
/** One line of a suggestion file. */
export interface CurationSuggestion {
    task: string;
    taskUpdatedAt: string;
    proposal: Omit<CurationProposal, "assessed">;
    reasons: string[];
    sources: string[];
}
export declare const CURATION_SUGGESTION_SCHEMA = "curation-suggestion/1";
export interface CurationHistoryRow {
    at: string;
    actor: string;
    action: string;
    proposal_id: string | null;
    finding_kind: CurationFindingKind | null;
    target: CurationTarget | null;
    rationale: string;
}
export interface CurationDismissal {
    kind: CurationFindingKind;
    target: CurationTarget | null;
    at: string;
    actor: string;
}
export interface CurationBlock {
    schema: typeof CURATION_SCHEMA;
    findings: CurationFinding[];
    proposals: CurationProposal[];
    history: CurationHistoryRow[];
    dismissed: CurationDismissal[];
}
export type CurationRead = {
    state: "none";
} | {
    state: "ok";
    block: CurationBlock;
} | {
    state: "malformed";
    problem: string;
};
/** The issue's curation block, or the first field that keeps it from being read. */
export declare function readCuration(issue: Issue): CurationRead;
/** The suggestions of a JSON Lines file, and one problem for each line that cannot be read. */
export declare function parseSuggestions(text: string): {
    suggestions: CurationSuggestion[];
    problems: string[];
};
/**
 * The issue with the suggestions made for it as open proposals of its block, leaving out each one
 * the block already holds or its history names. A block that cannot be read is left as it is.
 */
export declare function withSuggestions(issue: Issue, suggestions: readonly CurationSuggestion[]): Issue;
/** Whether the block still asks for a decision; missing sections alone do not. */
export declare function curationNeedsReview(block: CurationBlock): boolean;
/** Whether the Review view lists the issue for curation: by its label, or by an undecided block. */
export declare function isCurationFlagged(issue: Issue): boolean;
/** What a card showed of an issue, field by field, for the write to compare with the store. */
export declare function curationShown(issue: Issue): Record<string, string>;
/** The fields whose value is no longer the one `shown` holds; a field `shown` lacks counts. */
export declare function curationChanges(shown: Readonly<Record<string, unknown>>, now: Issue): string[];
export type CurationSubject = {
    proposal: string;
} | {
    finding: {
        kind: CurationFindingKind;
        target: CurationTarget | null;
    };
};
/**
 * One decision on a card. `relink` links the issue to `to` in place of the suggested target.
 * `reparent` moves it from the parent `from` to `to`, each `""` for none; a parent changes only
 * this way, so the page has shown both.
 */
export type CurationDecision = {
    action: "approve" | "reject";
    subject: CurationSubject;
    note: string;
} | {
    action: "relink";
    subject: CurationSubject;
    note: string;
    to: string;
} | {
    action: "reparent";
    subject: CurationSubject;
    note: string;
    from: string;
    to: string;
};
/** The issue fields a decision sets, beside the block itself. */
export interface CurationFields {
    title?: string;
    description?: string;
    acceptanceCriteria?: string;
    design?: string;
    status?: string;
    priority?: Priority;
    parent?: string;
}
export interface CurationWrite {
    block: CurationBlock;
    fields: CurationFields;
    /** Whether the review label goes, because nothing in the block is undecided any more. */
    settled: boolean;
    /** The issue to link with `relates-to`, when it is not linked yet. */
    link?: string;
    /** The reason to close the issue with. */
    close?: string;
}
export type CurationOutcome = {
    ok: true;
    value: CurationWrite;
} | {
    ok: false;
    error: {
        kind: "invalid" | "stale";
        message: string;
    };
};
/** Why a note cannot go in the block, whose text holds no address, host name or file path. */
export declare function curationNoteProblem(note: string): string | undefined;
/** The decisions a finding or proposal of `kind` takes, in the order a card offers them. */
export declare function curationActions(kind: CurationFindingKind | CurationProposalKind): CurationDecision["action"][];
/**
 * The write a decision makes to `issue`, stamped `at`. A decided finding leaves the findings and
 * joins the dismissed ones, so a later sweep does not raise it again; a decided proposal keeps its
 * place with its new state. A suggestion from a file joins the block only once it is decided. Every
 * decision adds one history row.
 */
export declare function decideCuration(issue: Issue, decision: CurationDecision, at: string): CurationOutcome;
export {};
