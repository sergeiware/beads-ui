import { type BdArgv, CLOSED_STATUS, closeArgv, type Priority } from "@beads-ui/core";
import { issueIdArg, statusArg } from "@beads-ui/core/argv.ts";

/** The fields `bd update` writes, in the flag forms the core's editArgv and moveArgv use. */
export interface UpdateFields {
  title?: string;
  description?: string;
  acceptanceCriteria?: string;
  design?: string;
  status?: string;
  priority?: Priority;
  type?: string;
  assignee?: string;
  due?: string;
  estimatedMinutes?: number;
  /** The new parent's id; `""` leaves the issue without one. */
  parent?: string;
  addLabels?: readonly string[];
  removeLabels?: readonly string[];
  /**
   * Top-level metadata keys to set; bd merges them into the issue's metadata, replacing each named
   * key whole, and keeps every other key. Sent as one JSON object, so a value is never retyped from its spelling.
   */
  metadata?: Readonly<Record<string, unknown>>;
}

/** bd writes nothing and exits 13 when a guard no longer holds. */
export interface UpdateGuard {
  ifStatus?: string;
  /** `""` requires the issue to be unassigned. */
  ifAssignee?: string;
  /** The revision `bd show` read: any write to the issue since then makes this one stale. */
  ifRevision?: string;
  /**
   * bd's `--force`: lets the write replace another actor's live in_progress claim. Only for a
   * claim the fleet's liveness check proved abandoned (web app design T-W2.2). bd takes it with
   * `ifStatus` but refuses it beside `ifAssignee`.
   */
  force?: boolean;
}

function labelArg(label: string): string {
  if (label === "" || label.includes(",")) {
    throw new RangeError(`invalid label for a bd argument: ${JSON.stringify(label)}`);
  }
  return label;
}

export function updateArgv(
  id: string,
  fields: UpdateFields,
  guard: UpdateGuard = {},
  revision: string | undefined = guard.ifRevision,
): BdArgv {
  const flags: string[] = [];
  if (fields.title !== undefined) flags.push(`--title=${fields.title}`);
  if (fields.description !== undefined) flags.push(`--description=${fields.description}`);
  if (fields.acceptanceCriteria !== undefined) {
    flags.push(`--acceptance=${fields.acceptanceCriteria}`);
  }
  if (fields.design !== undefined) flags.push(`--design=${fields.design}`);
  if (fields.status !== undefined && fields.status !== CLOSED_STATUS) {
    flags.push("--status", statusArg(fields.status));
  }
  if (fields.priority !== undefined) flags.push(`--priority=${fields.priority}`);
  if (fields.type !== undefined) flags.push(`--type=${fields.type}`);
  if (fields.assignee !== undefined) flags.push(`--assignee=${fields.assignee}`);
  if (fields.due !== undefined) flags.push(`--due=${fields.due}`);
  if (fields.estimatedMinutes !== undefined) flags.push(`--estimate=${fields.estimatedMinutes}`);
  if (fields.parent !== undefined) {
    flags.push(`--parent=${fields.parent === "" ? "" : issueIdArg(fields.parent)}`);
  }
  for (const label of fields.addLabels ?? []) flags.push(`--add-label=${labelArg(label)}`);
  for (const label of fields.removeLabels ?? []) flags.push(`--remove-label=${labelArg(label)}`);
  if (fields.metadata !== undefined && Object.keys(fields.metadata).length > 0) {
    flags.push(`--metadata=${JSON.stringify(fields.metadata)}`);
  }
  if (fields.status === CLOSED_STATUS) {
    if (flags.length > 0 || guard.force === true) {
      throw new RangeError("a close update cannot include other fields or --force");
    }
    if (
      revision === undefined &&
      (guard.ifStatus !== undefined || guard.ifAssignee !== undefined)
    ) {
      throw new RangeError("a guarded close needs the current issue revision");
    }
    return closeArgv(id, undefined, revision);
  }
  if (flags.length === 0) throw new RangeError("bd update needs at least one field to write");
  if (guard.force === true && guard.ifAssignee !== undefined) {
    throw new RangeError("bd update refuses --force together with --if-assignee");
  }
  if (guard.ifStatus !== undefined) flags.push("--if-status", statusArg(guard.ifStatus));
  if (guard.ifAssignee !== undefined) flags.push(`--if-assignee=${guard.ifAssignee}`);
  if (guard.ifRevision !== undefined) {
    if (!/^-?\d+$/.test(guard.ifRevision)) {
      throw new RangeError(
        `invalid revision for a bd argument: ${JSON.stringify(guard.ifRevision)}`,
      );
    }
    flags.push(`--if-revision=${guard.ifRevision}`);
  }
  if (guard.force === true) flags.push("--force");
  return ["bd", "update", issueIdArg(id), ...flags, "--json"];
}
