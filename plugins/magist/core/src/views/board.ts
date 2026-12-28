import { CLOSED_PAGE_SIZE, moveArgv } from "../argv.js";
import { buildColumns, buildSwimlanes, type SwimlaneMode } from "../columns.js";
import { applyFilter, type Filter } from "../filter.js";
import { GUTTER_TREE_CHARS } from "../indicators.js";
import { CARD_FRAME_TREE_CHARS, PRESS_TREE_CHARS } from "../layout.js";
import type { BdArgv, Issue, RandomSource, Result, Status, StatusCategory } from "../model.js";
import { keyBetween, RANK_KEY, type RankError, rankNeighbours, readRank } from "../rank.js";
import type { SortSpec } from "../sort.js";
import { priorityToken, statusToken, type Token } from "../tokens.js";
import { asOf, priorityBadge, truncate } from "./text.js";

/** bd's exit status for a refused `--if-status` guard: the shown status was stale. */
export const STALE_WRITE_EXIT = 13;

export interface LoadError {
  /** The bd read that failed: `bd list`, or `bd statuses` when no statuses are known yet. */
  command: string;
  /** null when the read did not finish and has no exit status. */
  exitCode: number | null;
  message: string;
}

export interface PendingMove {
  from: string;
  to: string;
}

/** A reorder shown at once and not yet confirmed: the card's `metadata.rank` before and after. */
export interface PendingRank {
  /** undefined when the card had no rank. */
  from: unknown;
  to: string;
}

export interface BoardState {
  loaded: boolean;
  issues: Issue[];
  statuses: Status[];
  /** The surface clock's stamp for the last good load. */
  loadedAt?: string;
  /** The last failed load; the board keeps showing the last good one meanwhile. */
  loadError?: LoadError;
  /** Moves shown optimistically and not yet confirmed, by issue id. */
  pending: Readonly<Record<string, PendingMove>>;
  /** The last move another actor won (bd exit 13). */
  conflict?: { id: string; shown: string; attempted: string };
  /** The last move that failed for another reason. */
  moveError?: { id: string; exitCode: number; message: string };
  /** Reorders shown optimistically and not yet confirmed, by issue id (views.rank). */
  ranking?: Readonly<Record<string, PendingRank>>;
  /** The last reorder another actor won: the card changed before its rank was written. */
  rankConflict?: { id: string };
  /** The last reorder that failed for another reason; exitCode null when bd never ran it. */
  rankError?: { id: string; exitCode: number | null; message: string };
  /** Issue ids to re-read with `bd show` (showArgv) and feed back as `issue-refreshed`. */
  refresh: string[];
}

export type BoardEvent =
  | { type: "load-succeeded"; issues: Issue[]; statuses: Status[]; at: string }
  | { type: "load-failed"; command?: string; exitCode: number | null; message: string }
  | { type: "move-requested"; id: string; to: string }
  | { type: "move-succeeded"; id: string }
  | { type: "move-failed"; id: string; exitCode: number; message: string }
  | { type: "issue-refreshed"; issue: Issue }
  | { type: "rank-requested"; id: string; key: string }
  | { type: "rank-succeeded"; id: string; key: string }
  | { type: "rank-failed"; id: string; exitCode: number | null; message: string };

export const INITIAL_BOARD_STATE: BoardState = {
  loaded: false,
  issues: [],
  statuses: [],
  pending: {},
  refresh: [],
};

function withStatus(issues: readonly Issue[], id: string, status: string): Issue[] {
  return issues.map((issue) => (issue.id === id ? { ...issue, status } : issue));
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

function withRank(issues: readonly Issue[], id: string, rank: unknown): Issue[] {
  return issues.map((issue) => {
    if (issue.id !== id) return issue;
    const metadata = { ...issue.metadata };
    if (rank === undefined) delete metadata[RANK_KEY];
    else metadata[RANK_KEY] = rank;
    return { ...issue, metadata };
  });
}

function withoutOutcomes(state: BoardState): BoardState {
  const { conflict: _c, moveError: _m, rankConflict: _rc, rankError: _re, ...rest } = state;
  return rest;
}

export function reduceBoard(state: BoardState, event: BoardEvent): BoardState {
  switch (event.type) {
    case "load-succeeded": {
      let issues = event.issues;
      for (const [id, move] of Object.entries(state.pending))
        issues = withStatus(issues, id, move.to);
      for (const [id, rank] of Object.entries(state.ranking ?? {}))
        issues = withRank(issues, id, rank.to);
      const { loadError: _cleared, ...rest } = state;
      return { ...rest, loaded: true, issues, statuses: event.statuses, loadedAt: event.at };
    }
    case "load-failed":
      return {
        ...state,
        loadError: {
          command: event.command ?? "bd list",
          exitCode: event.exitCode,
          message: event.message,
        },
      };
    case "move-requested": {
      const issue = state.issues.find((candidate) => candidate.id === event.id);
      if (issue === undefined || busy(state, event.id)) return state;
      return {
        ...withoutOutcomes(state),
        issues: withStatus(state.issues, event.id, event.to),
        pending: { ...state.pending, [event.id]: { from: issue.status, to: event.to } },
      };
    }
    case "move-succeeded": {
      if (state.pending[event.id] === undefined) return state;
      return { ...state, pending: withoutKey(state.pending, event.id) };
    }
    case "move-failed": {
      const move = state.pending[event.id];
      if (move === undefined) return state;
      const restored = {
        ...state,
        issues: withStatus(state.issues, event.id, move.from),
        pending: withoutKey(state.pending, event.id),
      };
      if (event.exitCode === STALE_WRITE_EXIT) {
        return {
          ...restored,
          conflict: { id: event.id, shown: move.from, attempted: move.to },
          refresh: restored.refresh.includes(event.id)
            ? restored.refresh
            : [...restored.refresh, event.id],
        };
      }
      return {
        ...restored,
        moveError: { id: event.id, exitCode: event.exitCode, message: event.message },
      };
    }
    case "issue-refreshed": {
      const { issue } = event;
      const known = state.issues.some((candidate) => candidate.id === issue.id);
      return {
        ...state,
        issues: known
          ? state.issues.map((candidate) => (candidate.id === issue.id ? issue : candidate))
          : [...state.issues, issue],
        refresh: state.refresh.filter((id) => id !== issue.id),
      };
    }
    case "rank-requested": {
      const issue = state.issues.find((candidate) => candidate.id === event.id);
      if (issue === undefined || busy(state, event.id)) return state;
      return {
        ...withoutOutcomes(state),
        issues: withRank(state.issues, event.id, event.key),
        ranking: {
          ...state.ranking,
          [event.id]: { from: issue.metadata[RANK_KEY], to: event.key },
        },
      };
    }
    case "rank-succeeded": {
      if (state.ranking?.[event.id] === undefined) return state;
      return {
        ...state,
        issues: withRank(state.issues, event.id, event.key),
        ranking: withoutKey(state.ranking, event.id),
      };
    }
    case "rank-failed": {
      const rank = state.ranking?.[event.id];
      if (rank === undefined || state.ranking === undefined) return state;
      const restored = {
        ...state,
        issues: withRank(state.issues, event.id, rank.from),
        ranking: withoutKey(state.ranking, event.id),
      };
      if (event.exitCode === STALE_WRITE_EXIT) {
        return {
          ...restored,
          rankConflict: { id: event.id },
          refresh: restored.refresh.includes(event.id)
            ? restored.refresh
            : [...restored.refresh, event.id],
        };
      }
      return {
        ...restored,
        rankError: { id: event.id, exitCode: event.exitCode, message: event.message },
      };
    }
  }
}

const busy = (state: BoardState, id: string): boolean =>
  state.pending[id] !== undefined || state.ranking?.[id] !== undefined;

export type MoveError =
  | { kind: "unknown-issue"; message: string }
  | { kind: "unknown-status"; message: string }
  | { kind: "same-status"; message: string }
  | { kind: "move-pending"; message: string };

/**
 * What picking `to` in a card's Move to control does: the guarded `bd update`, and the event that
 * shows the move at once. The surface dispatches the event, runs the argv, then dispatches
 * `move-succeeded` or `move-failed` with bd's exit status.
 */
export function planMove(
  state: BoardState,
  id: string,
  to: string,
): Result<{ argv: BdArgv; event: BoardEvent }, MoveError> {
  const issue = state.issues.find((candidate) => candidate.id === id);
  if (issue === undefined) {
    return { ok: false, error: { kind: "unknown-issue", message: `${id} is not on the board` } };
  }
  if (busy(state, id)) {
    return { ok: false, error: { kind: "move-pending", message: `${id} is still moving` } };
  }
  if (!state.statuses.some((status) => status.name === to)) {
    return { ok: false, error: { kind: "unknown-status", message: `${to} is not a bd status` } };
  }
  if (issue.status === to) {
    return { ok: false, error: { kind: "same-status", message: `${id} is already ${to}` } };
  }
  return {
    ok: true,
    value: { argv: moveArgv(id, to, issue.status), event: { type: "move-requested", id, to } },
  };
}

export type RankPlanError = MoveError | RankError | { kind: "same-place"; message: string };

/** A planned reorder: the event that shows it, and what the write is checked against. */
export interface RankPlan {
  event: Extract<BoardEvent, { type: "rank-requested" }>;
  /** The card's drawn status, which guards the write as a move's is. */
  shown: string;
  /** The ranked neighbours the key falls between, by id; the server re-reads their keys. */
  above?: string;
  below?: string;
}

/**
 * What dropping `id` at slot `index` of its own column does under views.rank (D-6): a key
 * between the slot's ranked neighbours, written to the card alone, so no other card is
 * renumbered. `index` counts slots in the column's drawn order with the card taken out.
 */
export function planRank(
  state: BoardState,
  id: string,
  index: number,
  random: RandomSource,
): Result<RankPlan, RankPlanError> {
  const issue = state.issues.find((candidate) => candidate.id === id);
  if (issue === undefined) {
    return { ok: false, error: { kind: "unknown-issue", message: `${id} is not on the board` } };
  }
  if (busy(state, id)) {
    return { ok: false, error: { kind: "move-pending", message: `${id} is still moving` } };
  }
  const column =
    buildColumns(state.statuses, state.issues, { rank: true }).columns.find(
      (candidate) => candidate.status.name === issue.status,
    )?.issues ?? [];
  const { above, below } = rankNeighbours(column, id, index);
  const keyOf = (neighbour: Issue | undefined): string | undefined => {
    const read = neighbour === undefined ? undefined : readRank(neighbour);
    return read?.kind === "ranked" ? read.key : undefined;
  };
  const current = readRank(issue);
  const low = keyOf(above);
  const high = keyOf(below);
  if (
    current.kind === "ranked" &&
    (low === undefined || low < current.key) &&
    (high === undefined || current.key < high)
  ) {
    return { ok: false, error: { kind: "same-place", message: `${id} is already there` } };
  }
  const key = keyBetween(low, high, random);
  if (!key.ok) return key;
  const plan: RankPlan = {
    event: { type: "rank-requested", id, key: key.value },
    shown: issue.status,
  };
  if (above !== undefined) plan.above = above.id;
  if (below !== undefined) plan.below = below.id;
  return { ok: true, value: plan };
}

export interface CardView {
  id: string;
  displayId: string;
  title: string;
  priority: string;
  priorityToken: Token;
  assignee: string;
  /** The Move to options: every other status, in column order. */
  moveTargets: string[];
  pending: boolean;
}

export interface ColumnHeaderView {
  status: string;
  /** The status category, which the surface groups columns by (Mockups: one Box per group). */
  category: StatusCategory;
  label: string;
  count: number;
  token: Token;
  overLimit: boolean;
}

/** Which page of a list is drawn: `from` to `to` (1-based, inclusive) of `total` items. */
export interface PageView {
  /** What the surface keys the page by: a cell's `cellKey`, or `lanes`. */
  key: string;
  page: number;
  pages: number;
  from: number;
  to: number;
  total: number;
}

export interface LaneView {
  key: string;
  label: string;
  /** One card list per column, aligned with `columns`: the cell's page that is drawn. */
  cells: CardView[][];
  /** Each cell's page, aligned with `cells`; `pages` is 1 when the cell fits. */
  pages: PageView[];
}

export interface BoardView {
  loading: boolean;
  asOf?: string;
  /** The columns the drawn lane page shows: every column, unless `columnWindow` says otherwise. */
  columns: ColumnHeaderView[];
  /** The swimlanes on the drawn lane page. */
  lanes: LaneView[];
  /** Which swimlanes are drawn; `pages` is 1 when every lane fits. */
  lanePage: PageView;
  /**
   * Set when the drawn page is one lane split by columns, as one card in each of its columns
   * would pass the budget: `from` to `to` (1-based) of `total` columns. The lane page steps them.
   */
  columnWindow?: { from: number; to: number; total: number };
  /** Issues whose status bd did not list: the drawn page of them. */
  unplaced: CardView[];
  unplacedPage: PageView;
  errorLine?: string;
  conflictLine?: string;
  filterLine?: string;
}

export interface BoardViewOptions {
  /** Width of one column in terminal columns; every string is cut to fit it. */
  columnWidth: number;
  swimlane?: SwimlaneMode;
  softWipLimit?: Readonly<Record<string, number>>;
  filter?: Filter;
  readyIds?: ReadonlySet<string>;
  sort?: SortSpec;
  /** `views.rank`: each column in rank order (buildColumns). */
  rank?: boolean;
  /**
   * Pages the board so the drawn tree stays within a budget: a mod tree is cut off past 100,000
   * serialized characters. Without it every card is drawn on one page.
   */
  pageLimit?: BoardPageLimit;
  /** The page each cell shows, by `cellKey`; the first page when absent. */
  pages?: Readonly<Record<string, number>>;
  /** The lane page shown; the first when absent. */
  lanePage?: number;
  /** The page of unplaced cards shown; the first when absent. */
  unplacedPage?: number;
}

/**
 * The board's drawing budget, in estimated serialized characters. Lanes are grouped into lane
 * pages that fit `budget` with `minPerCell` cards per cell, and each lane page draws the most
 * cards per cell page, up to `perCell`, that still fit. A lane that does not fit with one card
 * per cell is split by columns instead, into windows that do.
 *
 * Every card's Move to carries every status, so a card costs `card`, plus `cardText` for each
 * terminal column of its width, plus `option` and `nameChar` per serialized character of the name
 * for each status. A header carries its status twice (key and label), a pager three times.
 */
export interface BoardPageLimit {
  perCell: number;
  /** The cards per cell a lane page keeps room for before it takes another lane. */
  minPerCell: number;
  budget: number;
  /** One card's fixed part: its lines' props, the Move to's own props, the detail button. */
  card: number;
  /** Per column of width: the id, title and assignee lines are each cut to the width. */
  cardText: number;
  /** One Move to option beside its status name. */
  option: number;
  /** Per serialized character of a status name, wherever it is drawn. */
  nameChar: number;
  /** A paged cell's back and more controls with the range between them, beside its status. */
  pager: number;
  /** One column header, drawn in every lane, beside its status. */
  header: number;
  /** A lane's own label and boxes. */
  lane: number;
}

/**
 * The mod's budget, from the drawing measured with `claude plugin test` (2026-10-21): an option
 * is `{"value":<name>},`, 11 characters beside the quoted name; a card with one option and 90
 * characters of text lines serialized to 773, so 666 beside them, and 700 leaves room for longer
 * press handles and the pending mark. Each button also draws in the clickable affordance
 * (T-2C.14), PRESS_TREE_CHARS a button: one on a card, two on a pager; its indicator
 * gutter (D-41), GUTTER_TREE_CHARS a card; and its accented frame (T-2C.12),
 * CARD_FRAME_TREE_CHARS a card. The tests at 600 cards
 * (hooks/pane.test.ts), with this store's nine statuses and with 30 statuses of 40 characters,
 * hold every page under 100,000 with the rest of the pane; the 70,000 leaves room for the
 * header, toolbar, nav and lines, whose own buttons the affordance grew by about 8,000.
 */
export const BOARD_PAGE_LIMIT: BoardPageLimit = {
  perCell: CLOSED_PAGE_SIZE,
  minPerCell: 5,
  budget: 70_000,
  card: 700 + PRESS_TREE_CHARS + GUTTER_TREE_CHARS + CARD_FRAME_TREE_CHARS,
  cardText: 3,
  option: 11,
  nameChar: 1,
  pager: 450 + 2 * PRESS_TREE_CHARS,
  header: 150,
  lane: 200,
};

/** What each drawn part costs on this board, from its statuses and its column width. */
interface DrawCosts {
  card: number;
  lane: number;
  /** Per column: its header, and its pager when its cell is paged. */
  headers: number[];
  pagers: number[];
}

/** A string's length as the drawn tree serializes it: JSON's quotes and escapes. */
const serialized = (text: string): number => JSON.stringify(text).length;

function drawCosts(limit: BoardPageLimit, order: readonly string[], width: number): DrawCosts {
  const name = (status: string) => limit.nameChar * serialized(status);
  return {
    card:
      limit.card +
      limit.cardText * width +
      order.reduce((sum, status) => sum + limit.option + name(status), 0),
    lane: limit.lane,
    headers: order.map((status) => limit.header + 2 * name(status)),
    pagers: order.map((status) => limit.pager + 3 * name(status)),
  };
}

/** The key a cell's page goes by: the lane's key and the column's status. */
export const cellKey = (laneKey: string, status: string): string => `${laneKey}:${status}`;

/** The page `delta` steps from `page`, wrapping from the last page to the first and back. */
export function stepPage(page: number, pages: number, delta: number): number {
  if (!(pages >= 1)) return 0;
  return (((page + delta) % pages) + pages) % pages;
}

/** The page of `total` items, `size` to a page, that `wanted` names, clamped to the last one. */
export function pageOf(key: string, total: number, size: number, wanted = 0): PageView {
  const pages = Math.max(1, Math.ceil(total / Math.max(1, size)));
  const page = Math.min(Math.max(0, Math.floor(wanted) || 0), pages - 1);
  const from = total === 0 ? 0 : (page === 0 ? 0 : page * size) + 1;
  const to = Math.min(total, (page + 1) * size);
  return { key, page, pages, from, to, total };
}

/**
 * The drawing cost of lanes whose cell sizes are `cells`, at `size` cards per cell page, drawing
 * the columns from `from` up to `to`.
 */
function costOf(
  costs: DrawCosts,
  cells: readonly number[][],
  size: number,
  from: number,
  to: number,
): number {
  let cost = 0;
  for (const lane of cells) {
    cost += costs.lane;
    for (let i = from; i < to; i++) {
      cost += costs.headers[i] ?? 0;
      const count = lane[i] ?? 0;
      if (count === 0) continue;
      cost += Math.min(count, size) * costs.card + (count > size ? (costs.pagers[i] ?? 0) : 0);
    }
  }
  return cost;
}

/** One lane page: lanes `start` to `end`, columns `from` to `to` (end-exclusive), `size` a cell. */
interface Span {
  start: number;
  end: number;
  size: number;
  from: number;
  to: number;
}

/**
 * Splits the lanes into lane pages and picks each page's cell page size: a lane page takes lanes
 * while `minPerCell` cards per cell fit the budget (always at least one lane), then the size is
 * the most cards per cell, up to `perCell`, that fit, and never under one. A lane that passes the
 * budget alone at one card per cell gets pages of its own instead, each a window of its columns
 * taken while `minPerCell` cards per cell fit (always at least one column).
 */
function planPages(
  limit: BoardPageLimit | undefined,
  costs: DrawCosts | undefined,
  cells: readonly number[][],
  columns: number,
  extra: number,
): Span[] {
  if (limit === undefined || costs === undefined) {
    return [{ start: 0, end: cells.length, size: Number.POSITIVE_INFINITY, from: 0, to: columns }];
  }
  const budget = limit.budget - extra;
  const room = Math.max(1, limit.minPerCell);
  const fits = (lanes: readonly number[][], size: number, from: number, to: number) =>
    costOf(costs, lanes, size, from, to) <= budget;
  const sized = (lanes: readonly number[][], from: number, to: number) => {
    let size = limit.perCell;
    while (size > 1 && !fits(lanes, size, from, to)) size--;
    return size;
  };
  const spans: Span[] = [];
  let start = 0;
  while (start < cells.length || spans.length === 0) {
    const alone = cells.slice(start, start + 1);
    if (start < cells.length && columns > 1 && !fits(alone, 1, 0, columns)) {
      for (let from = 0; from < columns; ) {
        let to = from + 1;
        while (to < columns && fits(alone, room, from, to + 1)) to++;
        spans.push({ start, end: start + 1, size: sized(alone, from, to), from, to });
        from = to;
      }
      start++;
      continue;
    }
    let end = Math.min(cells.length, start + 1);
    while (end < cells.length && fits(cells.slice(start, end + 1), room, 0, columns)) end++;
    spans.push({
      start,
      end,
      size: sized(cells.slice(start, end), 0, columns),
      from: 0,
      to: columns,
    });
    if (end <= start) break;
    start = end;
  }
  return spans;
}

function errorLine(state: BoardState): string | undefined {
  const error = state.loadError;
  if (error === undefined) return undefined;
  const what =
    error.exitCode === null
      ? `${error.command} did not finish`
      : error.exitCode === 0
        ? `${error.command} gave output magist cannot read`
        : `${error.command} failed (exit ${error.exitCode})`;
  const detail = error.message === "" ? "" : `: ${error.message}`;
  const kept = state.loadedAt === undefined ? "" : `; showing the board ${asOf(state.loadedAt)}`;
  return `${what}${detail}${kept}; retrying on the next refresh`;
}

function conflictLine(state: BoardState): string | undefined {
  if (state.conflict !== undefined) {
    const { id, shown, attempted } = state.conflict;
    return `${id} changed elsewhere before the move to ${attempted}; restored to ${shown} and refreshed`;
  }
  if (state.moveError !== undefined) {
    const { id, exitCode, message } = state.moveError;
    return `moving ${id} failed (exit ${exitCode}): ${message}`;
  }
  if (state.rankConflict !== undefined) {
    return `${state.rankConflict.id} changed elsewhere before the reorder; restored and refreshed`;
  }
  if (state.rankError !== undefined) {
    const { id, exitCode, message } = state.rankError;
    return `reordering ${id} failed${exitCode === null ? "" : ` (exit ${exitCode})`}: ${message}`;
  }
  return undefined;
}

export function boardView(state: BoardState, options: BoardViewOptions): BoardView {
  const width = options.columnWidth;
  let issues = state.issues;
  let filterLine: string | undefined;
  if (options.filter !== undefined) {
    const context = options.readyIds === undefined ? {} : { readyIds: options.readyIds };
    const filtered = applyFilter(issues, options.filter, context);
    if (filtered.ok) issues = filtered.value;
    else filterLine = filtered.error.message;
  }

  const columnOptions = {
    ...(options.softWipLimit === undefined ? {} : { softWipLimit: options.softWipLimit }),
    ...(options.sort === undefined ? {} : { sort: options.sort }),
    ...(options.rank === undefined ? {} : { rank: options.rank }),
  };
  const { columns, unplaced } = buildColumns(state.statuses, issues, columnOptions);
  const total = buildColumns(state.statuses, state.issues, columnOptions).columns;
  const order = columns.map((column) => column.status.name);

  const card = (issue: Issue): CardView => ({
    id: issue.id,
    displayId: truncate(issue.displayId ?? issue.id, width),
    title: truncate(issue.title, width),
    priority: priorityBadge(issue.priority),
    priorityToken: priorityToken(issue.priority),
    assignee: issue.assignee === undefined ? "" : truncate(`@${issue.assignee}`, width),
    moveTargets: order.filter((name) => name !== issue.status),
    pending: state.pending[issue.id] !== undefined,
  });

  const lanes = buildSwimlanes(
    columns.flatMap((column) => column.issues),
    options.swimlane ?? "none",
    state.issues,
  );
  const limit = options.pageLimit;
  const members = lanes.map((lane) =>
    columns.map((column) => lane.issues.filter((issue) => issue.status === column.status.name)),
  );
  const costs = limit === undefined ? undefined : drawCosts(limit, order, width);
  const unplacedSize = limit?.perCell ?? Number.POSITIVE_INFINITY;
  const unplacedPage = pageOf("unplaced", unplaced.length, unplacedSize, options.unplacedPage);
  const drawnUnplaced = unplaced.slice(
    unplacedPage.from === 0 ? 0 : unplacedPage.from - 1,
    unplacedPage.to,
  );
  const unplacedCost =
    limit === undefined || costs === undefined || unplaced.length === 0
      ? 0
      : limit.header +
        drawnUnplaced.reduce(
          (sum, issue) =>
            sum + costs.card + limit.option + limit.nameChar * serialized(issue.status),
          0,
        ) +
        (unplacedPage.pages > 1 ? limit.pager : 0);
  const spans = planPages(
    limit,
    costs,
    members.map((lane) => lane.map((cell) => cell.length)),
    columns.length,
    unplacedCost,
  );
  const lanePage = Math.min(Math.max(0, Math.floor(options.lanePage ?? 0) || 0), spans.length - 1);
  const span = spans[lanePage] ?? {
    start: 0,
    end: lanes.length,
    size: unplacedSize,
    from: 0,
    to: columns.length,
  };
  const shown = columns.slice(span.from, span.to);
  const laneViews = lanes.slice(span.start, span.end).map((lane, offset): LaneView => {
    const cells: CardView[][] = [];
    const pages: PageView[] = [];
    shown.forEach((column, i) => {
      const cell = members[span.start + offset]?.[span.from + i] ?? [];
      const key = cellKey(lane.key, column.status.name);
      const page = pageOf(key, cell.length, span.size, options.pages?.[key]);
      pages.push(page);
      cells.push(cell.slice(page.from === 0 ? 0 : page.from - 1, page.to).map(card));
    });
    return {
      key: lane.key,
      label: truncate(lane.label, width * Math.max(1, shown.length)),
      cells,
      pages,
    };
  });

  const view: BoardView = {
    loading: !state.loaded,
    columns: shown.map((column, i): ColumnHeaderView => {
      const overLimit = total[span.from + i]?.overLimit ?? false;
      return {
        status: column.status.name,
        category: column.status.category,
        label: truncate(`${column.status.name} ${column.count}`, width),
        count: column.count,
        token: overLimit ? "warning" : statusToken(column.status.category),
        overLimit,
      };
    }),
    lanes: laneViews,
    lanePage: {
      key: "lanes",
      page: lanePage,
      pages: spans.length,
      from: lanes.length === 0 ? 0 : span.start + 1,
      to: span.end,
      total: lanes.length,
    },
    unplaced: drawnUnplaced.map(card),
    unplacedPage,
  };
  if (span.from > 0 || span.to < columns.length) {
    view.columnWindow = { from: span.from + 1, to: span.to, total: columns.length };
  }
  if (state.loadedAt !== undefined) view.asOf = asOf(state.loadedAt);
  const error = errorLine(state);
  if (error !== undefined) view.errorLine = error;
  const conflict = conflictLine(state);
  if (conflict !== undefined) view.conflictLine = conflict;
  if (filterLine !== undefined) view.filterLine = filterLine;
  return view;
}
