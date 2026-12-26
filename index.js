import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
// ../../plugins/beads-ui/core/src/model.ts
var STATUS_CATEGORIES = [
	"active",
	"wip",
	"frozen",
	"done"
];
`${"0".repeat(26)}`;
2 * (1 + {
	none: 0,
	tight: 1,
	loose: 2
}.tight);
// ../../plugins/beads-ui/core/src/glyphs.ts
var entry = (glyph, ascii, kind, meaning) => ({
	glyph,
	ascii,
	kind,
	meaning
});
var GLYPHS = {
	"pane.open": entry("◨", "+", "control", "open the pane, or move into it when it is open"),
	"pane.close": entry("⊠", "x", "control", "close the pane"),
	"row.open": entry("▸", ">", "control", "open the task's detail"),
	"row.menu": entry("⋮", ":", "control", "the task's options menu"),
	"move.earlier": entry("◂", "<", "control", "move the part one place left"),
	"move.later": entry("▸", ">", "control", "move the part one place right"),
	"list.above": entry("⇡", "^", "indicator", "rows above the ones drawn"),
	"list.below": entry("⇣", "v", "indicator", "rows below the ones drawn"),
	"status.in_progress": entry("◒", "%", "status", "in progress"),
	"status.blocked": entry("◉", "x", "status", "blocked"),
	"status.open": entry("◦", "o", "status", "open"),
	"status.done": entry("✓", "v", "status", "done in the band's window"),
	"band.expand": entry("▾", "v", "control", "the band's rows of every status the session owns"),
	"band.overview": entry("◫", "=", "control", "the band's overview: the views, drawn in the band"),
	"view.tasks": entry("✓", "v", "view", "the Tasks view"),
	"view.board": entry("⊞", "#", "view", "the Board view"),
	"view.backlog": entry("≣", "=", "view", "the Backlog view"),
	"view.sprint": entry("»", ">", "view", "the Sprint view"),
	"view.detail": entry("⊡", "i", "view", "the Detail view"),
	"view.timeline": entry("⇢", "-", "view", "the Timeline view"),
	"view.settings": entry("⊛", "*", "view", "the Settings view"),
	"view.review": entry("⁇", "?", "view", "the Review view"),
	"indicator.agent": entry("⟳", "*", "indicator", "an agent is working on it"),
	"indicator.blocked": entry("⊘", "!", "indicator", "blocked"),
	"indicator.review": entry("✎", "?", "indicator", "it has review items"),
	"text.more": entry("⋯", ".", "text", "text cut short, or a read still running"),
	"text.separator": entry("⋅", "|", "text", "between two hints"),
	"text.becomes": entry("⇾", ">", "text", "a field's new value")
};
/** `id`'s glyph, or its ASCII form when `ascii`. */
var glyphOf = (id, ascii = false) => ascii ? GLYPHS[id].ascii : GLYPHS[id].glyph;
new Map(Object.values(GLYPHS).map((one) => [one.glyph, one.ascii]));
glyphOf("status.in_progress"), glyphOf("status.blocked"), glyphOf("status.open");
// ../../plugins/beads-ui/core/src/views/raster.ts
/**
* Each token a Raster or a picture draws, as 0xRRGGBB. A Raster cell takes a 24-bit colour, not
* a theme key, so these are mid values that read on a light and a dark background, the
* Timeline's bar colours (T-2B.9) among them; `[theme]` sets any of them (rasterColorFor).
*/
var RASTER_TOKEN_COLORS = {
	"status.active": 6260695,
	"status.wip": 14124895,
	"status.frozen": 9079434,
	"status.done": 6270815,
	warning: 14135040,
	accent: 14124895,
	"text.dim": 5789784
};
/** `#rgb` or `#rrggbb` as 0xRRGGBB; undefined for anything else. */
function hexColor(hex) {
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
	if (short !== null) return Number.parseInt(`${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`, 16);
	const long = /^#([0-9a-f]{6})$/i.exec(hex);
	return long === null ? void 0 : Number.parseInt(long[1] ?? "", 16);
}
/** The 24-bit colour of `token`: its `[theme]` hex value when set, else RASTER_TOKEN_COLORS'. */
function rasterColorFor(token, overrides = {}) {
	const set = overrides[token];
	return (set === void 0 ? void 0 : hexColor(set)) ?? RASTER_TOKEN_COLORS[token] ?? 5789784;
}
rasterColorFor("status.active"), rasterColorFor("status.wip"), rasterColorFor("status.frozen"), rasterColorFor("status.done");
[...STATUS_CATEGORIES].reverse();
// ../../plugins/beads-ui/core/src/close-reason.ts
var DEFAULT_CLOSE_REASON_CLASSES = [
	"done",
	"superseded",
	"duplicate",
	"stale",
	"rejected"
];
// ../../plugins/beads-ui/core/src/mint.ts
var PY_SPACE = "[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
new RegExp(`^${PY_SPACE}*([+-]?\\p{Nd}+(?:_\\p{Nd}+)*)${PY_SPACE}*$`, "u");
// ../../plugins/beads-ui/core/src/curation.ts
/** The metadata key holding an issue's curation block, and the label a flagged issue carries. */
var CURATION_KEY = "curation";
var CURATION_SCHEMA = "curation/1";
var FINDING_KINDS = [
	"exact_url_duplicate",
	"exact_content_duplicate",
	"near_duplicate",
	"suggested_relates_to",
	"suggested_parent",
	"missing_sections"
];
var PROPOSAL_KINDS = [
	"relates_to",
	"parent",
	"content",
	"status",
	"close",
	"priority"
];
var PROPOSAL_STATES = [
	"open",
	"approved",
	"rejected"
];
var Malformed = class extends Error {};
var isRow = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function rowAt(value, path) {
	if (!isRow(value)) throw new Malformed(`${path} is not an object`);
	return value;
}
function rowsAt(value, path) {
	if (!Array.isArray(value)) throw new Malformed(`${path} is not a list`);
	return value.map((row, index) => rowAt(row, `${path}[${index}]`));
}
function textAt(row, key, path) {
	const value = row[key];
	if (typeof value !== "string") throw new Malformed(`${path}.${key} is not text`);
	return value;
}
function oneOf(allowed, row, key, path) {
	const value = textAt(row, key, path);
	const known = allowed.find((name) => name === value);
	if (known === void 0) throw new Malformed(`${path}.${key} is ${JSON.stringify(value)}`);
	return known;
}
function targetAt(row, path) {
	const target = rowAt(row.target, `${path}.target`);
	return {
		store: textAt(target, "store", `${path}.target`),
		key: textAt(target, "key", `${path}.target`)
	};
}
var targetOrNull = (row, path) => row.target === null ? null : targetAt(row, path);
function parseBlock(value) {
	const raw = rowAt(value, CURATION_KEY);
	if (raw.schema !== "curation/1") throw new Malformed(`${CURATION_KEY}.schema is ${JSON.stringify(raw.schema)}`);
	const findings = rowsAt(raw.findings, "findings").map((row, index) => {
		const path = `findings[${index}]`;
		const { score } = row;
		if (score !== null && typeof score !== "number") throw new Malformed(`${path}.score is not a number`);
		return {
			kind: oneOf(FINDING_KINDS, row, "kind", path),
			target: targetOrNull(row, path),
			score,
			detail: textAt(row, "detail", path)
		};
	});
	const proposals = rowsAt(raw.proposals, "proposals").map((row, index) => {
		const path = `proposals[${index}]`;
		return {
			...row,
			id: textAt(row, "id", path),
			kind: oneOf(PROPOSAL_KINDS, row, "kind", path),
			target: targetAt(row, path),
			payload: rowAt(row.payload, `${path}.payload`),
			rationale: textAt(row, "rationale", path),
			proposed_by: textAt(row, "proposed_by", path),
			proposed_at: textAt(row, "proposed_at", path),
			state: oneOf(PROPOSAL_STATES, row, "state", path)
		};
	});
	const history = rowsAt(raw.history, "history").map((row, index) => {
		const path = `history[${index}]`;
		return {
			...row,
			at: textAt(row, "at", path),
			actor: textAt(row, "actor", path),
			action: textAt(row, "action", path),
			proposal_id: row.proposal_id === null ? null : textAt(row, "proposal_id", path),
			finding_kind: row.finding_kind === null ? null : oneOf(FINDING_KINDS, row, "finding_kind", path),
			target: targetOrNull(row, path),
			rationale: textAt(row, "rationale", path)
		};
	});
	const dismissed = rowsAt(raw.dismissed, "dismissed").map((row, index) => {
		const path = `dismissed[${index}]`;
		return {
			kind: oneOf(FINDING_KINDS, row, "kind", path),
			target: targetOrNull(row, path),
			at: textAt(row, "at", path),
			actor: textAt(row, "actor", path)
		};
	});
	return {
		...raw,
		schema: CURATION_SCHEMA,
		findings,
		proposals,
		history,
		dismissed
	};
}
/** The issue's curation block, or the first field that keeps it from being read. */
function readCuration(issue) {
	const value = issue.metadata[CURATION_KEY];
	if (value === void 0 || value === null) return { state: "none" };
	try {
		return {
			state: "ok",
			block: parseBlock(value)
		};
	} catch (error) {
		if (error instanceof Malformed) return {
			state: "malformed",
			problem: error.message
		};
		throw error;
	}
}
var SHOWN_FIELDS = [
	["title", (issue) => issue.title],
	["description", (issue) => issue.description],
	["acceptance criteria", (issue) => issue.acceptanceCriteria],
	["design", (issue) => issue.design],
	["notes", (issue) => issue.notes],
	["status", (issue) => issue.status],
	["priority", (issue) => issue.priority],
	["type", (issue) => issue.type],
	["assignee", (issue) => issue.assignee],
	["parent", (issue) => issue.parent],
	["labels", (issue) => [...issue.labels].sort()],
	["links", (issue) => issue.dependencies.map(({ type, id }) => `${type} ${id}`).sort()],
	["curation", (issue) => issue.metadata[CURATION_KEY]]
];
function stable(value) {
	if (Array.isArray(value)) return value.map(stable);
	if (!isRow(value)) return value === void 0 || value === "" ? null : value;
	return Object.keys(value).sort().map((key) => [key, stable(value[key])]);
}
/** What a card showed of an issue, field by field, for the write to compare with the store. */
function curationShown(issue) {
	return Object.fromEntries(SHOWN_FIELDS.map(([name, read]) => [name, JSON.stringify(stable(read(issue)))]));
}
var NOTE_RULES = [
	[/@/, "an @ sign"],
	[/(?:^|[\s"'(=:])(?:~|\.{1,2})?\/[^\s/]+(?:\/|$|\s)/, "a file path"],
	[/(?:\b[A-Za-z]:)?\\/, "a file path"],
	[/\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i, "a host, address or file name"],
	[/\b\d{1,3}(?:\.\d{1,3}){3}\b/, "a host, address or file name"],
	[/\blocalhost\b/i, "a host, address or file name"]
];
/** Why a note cannot go in the block, whose text holds no address, host name or file path. */
function curationNoteProblem(note) {
	if (note.length > 500) return `the note is longer than 500 characters`;
	const broken = NOTE_RULES.find(([pattern]) => pattern.test(note));
	return broken === void 0 ? void 0 : `the note holds ${broken[1]}; leave it out`;
}
var FINDING_SUGGESTS = {
	exact_url_duplicate: "link",
	exact_content_duplicate: "link",
	near_duplicate: "link",
	suggested_relates_to: "link",
	suggested_parent: "parent",
	missing_sections: "sections"
};
var PROPOSAL_SUGGESTS = {
	relates_to: "link",
	parent: "parent",
	content: "content",
	status: "status",
	close: "close",
	priority: "priority"
};
/** The decisions a finding or proposal of `kind` takes, in the order a card offers them. */
function curationActions(kind) {
	const suggests = {
		...FINDING_SUGGESTS,
		...PROPOSAL_SUGGESTS
	}[kind];
	if (suggests === "link") return [
		"approve",
		"relink",
		"reject"
	];
	if (suggests === "parent") return ["reparent", "reject"];
	return suggests === "sections" ? ["reject"] : ["approve", "reject"];
}
// ../../plugins/beads-ui/core/src/dispatch-policy.ts
/** Cross-host carriers, in the fleet's ladder order (D-7). */
var CARRIERS = [
	"agent-mail",
	"buzz",
	"git-inbox"
];
/**
* Delivery on the target host (D-6): the notifier lands what a carrier brought, then the
* prompt-injection pointer, then the mod's submit, then the turn-end pull, which is the floor.
*/
var LOCAL_RUNGS = [
	"notifier",
	"prompt-injection",
	"mod-submit",
	"turn-end"
];
Object.freeze({
	coalesceWindowS: 20,
	maxPerSessionPerHour: 30,
	shownWithinS: 60,
	carriers: [...CARRIERS],
	local: [...LOCAL_RUNGS]
});
// ../../plugins/beads-ui/core/src/reviewList.ts
/** The item's own updated time: its answer's, else when it was held; the store keeps no other. */
var reviewUpdatedAt = (item) => item.answeredAt !== void 0 && item.answeredAt !== "" ? item.answeredAt : item.createdAt;
var timeOf$1 = (iso) => {
	const ms = Date.parse(iso);
	return Number.isNaN(ms) ? void 0 : ms;
};
/** Ascending, with a missing value after every present one. */
function ascending(a, b) {
	if (a === void 0 && b === void 0) return 0;
	if (a === void 0) return 1;
	if (b === void 0) return -1;
	return a < b ? -1 : a > b ? 1 : 0;
}
/** Newest first, with a missing or unreadable time last. */
function newestFirst(a, b) {
	const x = timeOf$1(a);
	const y = timeOf$1(b);
	return ascending(x === void 0 ? void 0 : -x, y === void 0 ? void 0 : -y);
}
var taskOf = (item) => item.task === "" || item.task === "none" ? void 0 : item.task;
function sortValue(item, sort) {
	switch (sort) {
		case "priority": return item.issue?.priority;
		case "task": return taskOf(item);
		case "epic": return item.issue?.parent;
		case "kind": return item.kind;
		case "session": return item.session;
		case "label": return [...item.issue?.labels ?? []].sort()[0];
		default: return;
	}
}
/**
* `items` ordered by `sort`: updated and created newest first, the others ascending with the items
* that have no value last; ties by updated, newest first, then by path.
*/
function sortReviewItems(items, sort) {
	return [...items].sort((a, b) => {
		return (sort === "updated" ? 0 : sort === "created" ? newestFirst(a.createdAt, b.createdAt) : ascending(sortValue(a, sort), sortValue(b, sort))) || newestFirst(reviewUpdatedAt(a), reviewUpdatedAt(b)) || ascending(a.path, b.path);
	});
}
/** The open, current items about `issue`, oldest first; none when it has none. */
function openItemsOf(index, issue) {
	const found = new Set(index.get(issue.id) ?? []);
	for (const item of issue.displayId === void 0 ? [] : index.get(issue.displayId) ?? []) found.add(item);
	return sortReviewItems([...found], "created").reverse();
}
// ../../plugins/beads-ui/core/src/indicators.ts
function indicatorRead(issues) {
	const byId = /* @__PURE__ */ new Map();
	const children = /* @__PURE__ */ new Map();
	for (const issue of issues) {
		byId.set(issue.id, issue);
		if (issue.parent === void 0) continue;
		const siblings = children.get(issue.parent);
		if (siblings === void 0) children.set(issue.parent, [issue]);
		else siblings.push(issue);
	}
	return {
		byId,
		children
	};
}
indicatorRead([]);
/** D-42: an agent row's title, `<name> agent: ` or `<name> coordinator agent: `. */
var AGENT_TITLE = /^\S+( coordinator)? agent: /;
var isAgentRow = (issue) => issue.labels.includes("agent") || AGENT_TITLE.test(issue.title);
/**
* D-42: the issue's in-progress agent rows, itself included when it is one. Shown when any is;
* dimmed when the registry was read and holds none of their assignees live.
*/
function detectAgent(context) {
	const { issue, read, live } = context;
	const rows = [issue, ...read.children.get(issue.id) ?? []].filter((one) => one.status === "in_progress" && isAgentRow(one));
	if (rows.length === 0) return void 0;
	if (live === void 0) return "on";
	return rows.some((row) => row.assignee !== void 0 && live.has(row.assignee)) ? "on" : "dim";
}
/**
* Blocked: status `blocked`, or a `blocks` dependency on an issue not closed, as the read has it
* (or as `bd show` embedded it). A blocker the read does not hold is taken as closed: the board's
* read holds every issue of its store that is not.
*/
function detectBlocked(context) {
	const { issue, read } = context;
	if (issue.status === "blocked") return "on";
	return issue.dependencies.some((dep) => {
		if (dep.type !== "blocks") return false;
		const status = read.byId.get(dep.id)?.status ?? dep.status;
		return status !== void 0 && status !== "closed";
	}) ? "on" : void 0;
}
/**
* Review (T-2C.7): at least one open, current held item of the pair is about the issue, by its bd
* id or its display id, as its Detail lists them (D-38).
*/
function detectReview(context) {
	const { issue, review } = context;
	if (review === void 0) return void 0;
	return openItemsOf(review, issue).length > 0 ? "on" : void 0;
}
var DEFAULT_INDICATORS = [
	{
		id: "agent",
		glyph: "indicator.agent",
		token: "accent",
		label: "an agent is working on it; dimmed when its session is not live on this host",
		detect: detectAgent
	},
	{
		id: "blocked",
		glyph: "indicator.blocked",
		token: "error",
		label: "blocked, or an open issue blocks it",
		detect: detectBlocked
	},
	{
		id: "review",
		glyph: "indicator.review",
		token: "warning",
		label: "an open, current review item is about it: a held decision, blocker or question",
		detect: detectReview
	}
];
/** The ordered registry: every surface reads the one instance, INDICATORS. */
var IndicatorRegistry = class {
	entries;
	constructor(entries) {
		this.entries = [...entries];
	}
	/** Adds `entry` at the end, or before `before`; returns what removes it again. */
	register(entry, before) {
		if (this.entries.some((one) => one.id === entry.id)) throw new RangeError(`indicator ${entry.id} is already registered`);
		const at = before === void 0 ? -1 : this.entries.findIndex((one) => one.id === before);
		if (at < 0) this.entries.push(entry);
		else this.entries.splice(at, 0, entry);
		return () => {
			const now = this.entries.indexOf(entry);
			if (now >= 0) this.entries.splice(now, 1);
		};
	}
	/** Every entry, planned ones included, in order. */
	all() {
		return [...this.entries];
	}
	/** The entries a gutter, the legend and Settings draw: every one not planned. */
	built() {
		return this.entries.filter((entry) => entry.planned !== true);
	}
	/** The built entries `switches` leaves on: every one the table does not set to false. */
	enabled(switches) {
		return this.built().filter((entry) => switches[entry.id] !== false);
	}
};
new IndicatorRegistry(DEFAULT_INDICATORS);
glyphOf("status.in_progress"), glyphOf("status.blocked"), glyphOf("status.open"), glyphOf("status.done");
glyphOf("view.tasks"), glyphOf("view.board"), glyphOf("view.backlog"), glyphOf("view.sprint"), glyphOf("view.detail"), glyphOf("view.timeline"), glyphOf("view.settings"), glyphOf("view.review");
Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
	return c >>> 0;
});
// src/curation/types.ts
/**
* A refused decision: nothing was written. `stale` means the task changed. Any other error leaves
* open whether the write happened, so the card is read again before the next decision.
*/
var CurationRefusal = class extends Error {
	stale;
	constructor(message, stale) {
		super(message);
		this.stale = stale;
	}
};
// src/curation/CurationCard.tsx
var HEADINGS = {
	exact_url_duplicate: "Same source as",
	exact_content_duplicate: "Same text as",
	near_duplicate: "Possible duplicate of",
	suggested_relates_to: "Related to",
	suggested_parent: "Could belong under",
	missing_sections: "Sections are missing",
	relates_to: "Related to",
	parent: "Could belong under",
	content: "Clearer text",
	status: "Another status",
	close: "Could be closed",
	priority: "Another priority"
};
var HINTS = {
	exact_url_duplicate: "Same source",
	exact_content_duplicate: "Same text",
	near_duplicate: "Possible duplicate",
	suggested_relates_to: "Related task",
	suggested_parent: "Another parent",
	missing_sections: "Missing sections",
	relates_to: "Related task",
	parent: "Another parent",
	content: "Clearer text",
	status: "Another status",
	close: "Could be closed",
	priority: "Another priority"
};
var FIELD_NAMES = {
	title: "Title",
	description: "Description",
	acceptance_criteria: "Acceptance criteria",
	design: "Design",
	status: "Status",
	priority: "Priority"
};
var HISTORY_VERBS = {
	approve: "Approved",
	reject: "Rejected",
	relink: "Linked to another task",
	reparent: "Changed the parent"
};
function suggestionsOf(issue) {
	const read = readCuration(issue);
	if (read.state !== "ok") return [];
	const findings = read.block.findings.map(({ kind, target, score, detail }) => ({
		key: `finding:${kind}:${target?.store ?? ""}:${target?.key ?? ""}`,
		kind,
		subject: { finding: {
			kind,
			target
		} },
		target,
		why: whyOf(kind, score, detail),
		payload: {}
	}));
	const proposals = read.block.proposals.filter((row) => row.state === "open").map((row) => ({
		key: `proposal:${row.id}`,
		kind: row.kind,
		subject: { proposal: row.id },
		target: row.kind === "relates_to" || row.kind === "parent" ? row.target : null,
		why: row.rationale,
		payload: row.payload,
		assessed: row.assessed
	}));
	return [...findings, ...proposals];
}
/** What a task's open suggestions propose, each kind once, for its row in the list. */
function curationHints(issue) {
	return [...new Set(suggestionsOf(issue).map(({ kind }) => HINTS[kind]))];
}
function whyOf(kind, score, detail) {
	if (score === null) return detail;
	if (kind === "suggested_parent") return `${score} words in common with that epic and its tasks`;
	return `${Math.round(score * 100)}% alike`;
}
function currentValue(issue, key) {
	if (key === "title") return issue.title;
	if (key === "description") return issue.description ?? "";
	if (key === "acceptance_criteria") return issue.acceptanceCriteria ?? "";
	if (key === "design") return issue.design ?? "";
	if (key === "priority") return `P${issue.priority}`;
	return key === "status" ? issue.status : "";
}
function proposedValue(key, value) {
	if (typeof value === "string") return value;
	return key === "priority" ? `P${value}` : JSON.stringify(value);
}
function approveLabel(suggestion) {
	if (suggestion.kind === "content") return "Use this text";
	if (suggestion.kind === "status") return "Set this status";
	if (suggestion.kind === "priority") return "Set this priority";
	return suggestion.kind === "close" ? "Close it" : "Link them";
}
function rejectLabel(kind) {
	if (kind.endsWith("_duplicate")) return "Not a duplicate";
	if (kind === "missing_sections") return "Leave it so";
	if (kind === "close") return "Keep it open";
	return kind.includes("relates_to") ? "Not related" : "Keep as it is";
}
function submitLabel(mode, chosen) {
	if (mode === "close") return "Close the task";
	if (mode === "relink") return "Link it";
	return chosen === "" ? "Remove the parent" : `Move to ${chosen}`;
}
var NOT_WRITTEN = "That did not go through.";
function refusalOf(error) {
	const text = error.message;
	if (error instanceof CurationRefusal) return {
		head: NOT_WRITTEN,
		text,
		reread: error.stale
	};
	return {
		head: "Read this task again before you decide.",
		text,
		reread: true
	};
}
function CurationCard({ repo, issue, source, hrefOf, reload, onRead }) {
	const read = useMemo(() => readCuration(issue), [issue]);
	const suggestions = useMemo(() => suggestionsOf(issue), [issue]);
	const [open, setOpen] = useState(void 0);
	const [to, setTo] = useState("");
	const [note, setNote] = useState("");
	const [reasonClass, setReasonClass] = useState("");
	const [busy, setBusy] = useState(false);
	const sending = useRef(false);
	const [refusal, setRefusal] = useState(void 0);
	const others = useOthers(source, repo, useMemo(() => [...new Set([
		issue.parent,
		...suggestions.map((one) => one.target?.key),
		...read.state === "ok" ? read.block.history.map((row) => row.target?.key) : []
	].filter((id) => id !== void 0 && id !== ""))], [
		issue.parent,
		suggestions,
		read
	]));
	const close = () => {
		setOpen(void 0);
		setTo("");
		setNote("");
		setReasonClass("");
	};
	const decide = async (decision) => {
		const problem = curationNoteProblem(decision.note);
		if (problem !== void 0) {
			setRefusal({
				head: NOT_WRITTEN,
				text: problem,
				reread: false
			});
			return;
		}
		if (sending.current) return;
		sending.current = true;
		setBusy(true);
		setRefusal(void 0);
		try {
			await source.decide(repo, issue.id, {
				...decision,
				shown: curationShown(issue)
			});
		} catch (error) {
			setRefusal(refusalOf(error));
			setBusy(false);
			return;
		} finally {
			sending.current = false;
		}
		close();
		try {
			await reload();
			onRead(`Saved. ${HISTORY_VERBS[decision.action] ?? decision.action}.`);
		} catch (error) {
			setRefusal({
				head: "Your decision is saved.",
				text: `The task could not be read again: ${error.message}`,
				reread: true
			});
		} finally {
			setBusy(false);
		}
	};
	const refresh = async () => {
		setBusy(true);
		try {
			await reload();
			close();
			setRefusal(void 0);
			onRead("");
		} catch (error) {
			setRefusal({
				head: "The task could not be read.",
				text: error.message,
				reread: true
			});
		} finally {
			setBusy(false);
		}
	};
	const locked = busy || refusal?.reread === true;
	const name = (id) => {
		const other = others[id];
		const href = other === void 0 ? void 0 : hrefOf(other);
		return /* @__PURE__ */ jsxs(Fragment, { children: [
			/* @__PURE__ */ jsx("span", {
				className: "bu-id",
				children: id
			}),
			" ",
			href === void 0 ? other?.title ?? "" : /* @__PURE__ */ jsx("a", {
				href,
				children: other?.title
			})
		] });
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "bu-curation-card",
		"aria-busy": busy,
		children: [
			refusal !== void 0 && /* @__PURE__ */ jsxs("div", {
				className: "bu-curation-refusal",
				role: "alert",
				children: [/* @__PURE__ */ jsxs("p", { children: [
					/* @__PURE__ */ jsx("strong", { children: refusal.head }),
					" ",
					refusal.text
				] }), refusal.reread && /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "bu-button bu-curation-primary",
					disabled: busy,
					onClick: () => void refresh(),
					children: "Show it as it is now"
				})]
			}),
			/* @__PURE__ */ jsx("h4", { children: "Suggestions" }),
			read.state === "malformed" && /* @__PURE__ */ jsxs("p", {
				className: "bu-read-error",
				role: "alert",
				children: ["The suggestions cannot be read: ", read.problem]
			}),
			read.state !== "malformed" && suggestions.length === 0 && /* @__PURE__ */ jsx("p", {
				className: "bu-dim",
				children: "Every suggestion is decided."
			}),
			suggestions.map((suggestion) => {
				const actions = curationActions(suggestion.kind);
				const { subject, target } = suggestion;
				const mode = open?.key === suggestion.key ? open.mode : void 0;
				const from = issue.parent ?? "";
				const chosen = to.trim();
				const ready = mode === "close" ? reasonClass !== "" && note.trim() !== "" : mode === "relink" ? chosen !== "" : chosen !== from;
				return /* @__PURE__ */ jsxs("section", {
					className: "bu-curation-suggestion",
					tabIndex: -1,
					"aria-label": `${HEADINGS[suggestion.kind]} ${target?.key ?? ""}`.trim(),
					children: [
						/* @__PURE__ */ jsxs("p", { children: [
							/* @__PURE__ */ jsx("strong", { children: HEADINGS[suggestion.kind] }),
							" ",
							target !== null && name(target.key)
						] }),
						Object.entries(suggestion.payload).map(([field, value]) => /* @__PURE__ */ jsxs("dl", {
							className: "bu-curation-change",
							children: [
								/* @__PURE__ */ jsxs("dt", { children: [FIELD_NAMES[field] ?? field, " now"] }),
								/* @__PURE__ */ jsx("dd", { children: currentValue(issue, field) || "Empty" }),
								/* @__PURE__ */ jsx("dt", { children: "After" }),
								/* @__PURE__ */ jsx("dd", { children: proposedValue(field, value) })
							]
						}, field)),
						suggestion.why !== "" && /* @__PURE__ */ jsx("p", {
							className: "bu-dim",
							children: suggestion.why
						}),
						suggestion.assessed !== void 0 && /* @__PURE__ */ jsx(Assessment, { ...suggestion.assessed }),
						mode === void 0 ? /* @__PURE__ */ jsxs("div", {
							className: "bu-curation-actions",
							children: [
								actions.includes("approve") && /* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button bu-curation-primary",
									disabled: locked,
									onClick: () => {
										if (suggestion.kind !== "close") {
											decide({
												action: "approve",
												subject,
												note: ""
											});
											return;
										}
										close();
										setOpen({
											key: suggestion.key,
											mode: "close"
										});
									},
									children: approveLabel(suggestion)
								}),
								actions.includes("reparent") && /* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button bu-curation-primary",
									disabled: locked,
									onClick: () => {
										close();
										setTo(target?.key ?? "");
										setOpen({
											key: suggestion.key,
											mode: "reparent"
										});
									},
									children: "Change parent"
								}),
								actions.includes("relink") && /* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button",
									disabled: locked,
									onClick: () => {
										close();
										setOpen({
											key: suggestion.key,
											mode: "relink"
										});
									},
									children: "Link another task"
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button",
									disabled: locked,
									onClick: () => void decide({
										action: "reject",
										subject,
										note: ""
									}),
									children: rejectLabel(suggestion.kind)
								})
							]
						}) : /* @__PURE__ */ jsxs("form", {
							className: "bu-curation-confirm",
							ref: focusFirstField,
							onSubmit: (event) => {
								event.preventDefault();
								const why = note.trim();
								if (mode === "close") decide({
									action: "approve",
									subject,
									note: `${reasonClass}: ${why}`
								});
								else if (mode === "relink") decide({
									action: "relink",
									subject,
									note: why,
									to: chosen
								});
								else decide({
									action: "reparent",
									subject,
									note: why,
									from,
									to: chosen
								});
							},
							children: [
								mode === "reparent" && /* @__PURE__ */ jsxs("dl", {
									className: "bu-curation-change",
									children: [
										/* @__PURE__ */ jsx("dt", { children: "Parent now" }),
										/* @__PURE__ */ jsx("dd", { children: from === "" ? "None" : name(from) }),
										/* @__PURE__ */ jsx("dt", { children: "After" }),
										/* @__PURE__ */ jsx("dd", { children: chosen === "" ? "None" : name(chosen) })
									]
								}),
								mode === "close" ? /* @__PURE__ */ jsxs("label", { children: [/* @__PURE__ */ jsx("span", { children: "Close as" }), /* @__PURE__ */ jsxs("select", {
									value: reasonClass,
									onChange: (event) => setReasonClass(event.target.value),
									children: [/* @__PURE__ */ jsx("option", {
										value: "",
										children: "Choose one"
									}), DEFAULT_CLOSE_REASON_CLASSES.map((one) => /* @__PURE__ */ jsx("option", { children: one }, one))]
								})] }) : /* @__PURE__ */ jsxs("label", { children: [/* @__PURE__ */ jsx("span", { children: mode === "reparent" ? "New parent" : "Task to link" }), /* @__PURE__ */ jsx("input", {
									value: to,
									onChange: (event) => setTo(event.target.value)
								})] }),
								/* @__PURE__ */ jsxs("label", { children: [/* @__PURE__ */ jsx("span", { children: mode === "close" ? "Reason to close it (kept in the history)" : "Why (optional, kept in the history)" }), /* @__PURE__ */ jsx("input", {
									value: note,
									onChange: (event) => setNote(event.target.value)
								})] }),
								/* @__PURE__ */ jsxs("div", {
									className: "bu-curation-actions",
									children: [/* @__PURE__ */ jsx("button", {
										type: "submit",
										className: "bu-button bu-curation-primary",
										disabled: locked || !ready,
										children: submitLabel(mode, chosen)
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										className: "bu-button",
										disabled: busy,
										onClick: (event) => {
											event.currentTarget.closest("section")?.focus();
											close();
										},
										children: "Cancel"
									})]
								})
							]
						})
					]
				}, suggestion.key);
			}),
			read.state === "ok" && read.block.history.length > 0 && /* @__PURE__ */ jsx(CurationHistory, {
				rows: read.block.history,
				name
			})
		]
	});
}
/** Why another tool made the suggestion, and whether the task is still the one it read. */
function Assessment({ changed, reasons, sources }) {
	return /* @__PURE__ */ jsxs(Fragment, { children: [changed && /* @__PURE__ */ jsx("p", {
		className: "bu-curation-changed",
		children: "This task changed after the suggestion was made."
	}), reasons.length + sources.length > 0 && /* @__PURE__ */ jsxs("details", { children: [/* @__PURE__ */ jsx("summary", { children: "Reasons and sources" }), /* @__PURE__ */ jsx("ul", { children: [.../* @__PURE__ */ new Set([...reasons, ...sources])].map((text) => /* @__PURE__ */ jsx("li", { children: text.startsWith("https://") ? /* @__PURE__ */ jsx("a", {
		href: text,
		target: "_blank",
		rel: "noreferrer",
		children: text
	}) : text }, text)) })] })] });
}
var focusFirstField = (form) => form?.querySelector("select, input")?.focus();
/** What was done, naming the suggestion when it was approved or rejected as it stood. */
function historyVerb({ action, finding_kind }) {
	const verb = HISTORY_VERBS[action] ?? action;
	if (finding_kind === null || action !== "approve" && action !== "reject") return verb;
	return `${verb}: ${HEADINGS[finding_kind].toLowerCase()}`;
}
/** `at` in the reader's own time zone, or as it is written when it is no date. */
function timeOf(at) {
	const date = new Date(at);
	if (Number.isNaN(date.getTime())) return at;
	return date.toLocaleString(void 0, {
		dateStyle: "medium",
		timeStyle: "short"
	});
}
function CurationHistory({ rows, name }) {
	return /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("h4", { children: "History" }), /* @__PURE__ */ jsx("ul", {
		className: "bu-curation-history",
		children: [...rows].reverse().map((row) => /* @__PURE__ */ jsxs("li", { children: [
			/* @__PURE__ */ jsx("time", {
				dateTime: row.at,
				className: "bu-dim",
				children: timeOf(row.at)
			}),
			" ",
			historyVerb(row),
			row.target !== null && /* @__PURE__ */ jsxs(Fragment, { children: [" ", name(row.target.key)] }),
			row.rationale !== "" && `. ${row.rationale}`
		] }, `${row.at}:${row.action}:${row.proposal_id ?? row.finding_kind ?? ""}`))
	})] });
}
/** The other tasks a card names; one that cannot be read keeps its id alone. */
function useOthers(source, repo, ids) {
	const [others, setOthers] = useState({});
	useEffect(() => {
		let current = true;
		for (const id of ids) source.read(repo, id).then((issue) => {
			if (current) setOthers((known) => ({
				...known,
				[id]: issue
			}));
		}, () => void 0);
		return () => {
			current = false;
		};
	}, [
		source,
		repo,
		ids
	]);
	return others;
}
// src/curation/CurationReview.tsx
var PAGE_SIZE = 15;
/** A store can be named by its folder; the last part says enough to a person. */
var shortNames = (text) => text.replace(/(^|\s)(?:\/[^\s/]+)+\/([^\s/:]+)/g, "$1$2");
var keyOf = (row) => `${row.repo}:${row.issue.id}`;
/**
* The tasks a curation pass flagged, and a card to decide each one. It brings its own reads and
* writes through `source`, so any page can show it alone.
*/
function CurationReview({ source, issueHref }) {
	const [rows, setRows] = useState(void 0);
	const [problems, setProblems] = useState([]);
	const [error, setError] = useState(void 0);
	const [selected, setSelected] = useState(void 0);
	const [detail, setDetail] = useState(void 0);
	const [detailError, setDetailError] = useState(void 0);
	const [page, setPage] = useState(0);
	const [kind, setKind] = useState("");
	const [said, setSaid] = useState("");
	const [missed, setMissed] = useState([]);
	const visit = useRef(0);
	const heading = useRef(null);
	const listHeading = useRef(null);
	const opener = useRef(null);
	const wanted = useRef("");
	const title = useId();
	const load = useCallback(async () => {
		try {
			const read = await source.list();
			setRows(read.rows);
			setProblems(read.problems);
			setError(void 0);
		} catch (failure) {
			setError(failure.message);
		}
	}, [source]);
	useEffect(() => {
		load();
	}, [load]);
	const readDetail = useCallback(async (row) => {
		const issue = await source.read(row.repo, row.issue.id);
		if (wanted.current === keyOf(row)) {
			setDetail(issue);
			setDetailError(void 0);
		}
	}, [source]);
	/** The card's own source: a decision that fails after its card was left is told above the list. */
	const watched = useMemo(() => ({
		list: () => source.list(),
		read: (repo, id) => source.read(repo, id),
		decide: async (repo, id, decision) => {
			const sentFrom = visit.current;
			setSaid("");
			try {
				await source.decide(repo, id, decision);
			} catch (failure) {
				if (visit.current !== sentFrom) {
					const text = `The decision on ${id} needs another look: ${failure.message}`;
					setMissed((known) => [...known, text]);
				}
				throw failure;
			}
		}
	}), [source]);
	const select = (row, button) => {
		opener.current = button;
		if (wanted.current === keyOf(row) && detail !== void 0) {
			heading.current?.focus();
			return;
		}
		visit.current += 1;
		wanted.current = keyOf(row);
		setSaid("");
		setSelected(row);
		setDetail(void 0);
		setDetailError(void 0);
		readDetail(row).catch((failure) => {
			if (wanted.current === keyOf(row)) setDetailError(failure.message);
		});
		requestAnimationFrame(() => heading.current?.focus());
	};
	const kinds = useMemo(() => {
		const counts = /* @__PURE__ */ new Map();
		for (const { issue } of rows ?? []) for (const hint of curationHints(issue)) counts.set(hint, (counts.get(hint) ?? 0) + 1);
		return [...counts].sort(([a], [b]) => a.localeCompare(b));
	}, [rows]);
	const chosen = kinds.some(([hint]) => hint === kind) ? kind : "";
	const list = (rows ?? []).filter(({ issue }) => chosen === "" || curationHints(issue).includes(chosen));
	const pages = Math.ceil(list.length / PAGE_SIZE);
	const at = Math.min(page, Math.max(0, pages - 1));
	const href = selected === void 0 ? void 0 : issueHref?.(selected);
	return /* @__PURE__ */ jsxs("section", {
		className: "bu-curation-section",
		"aria-labelledby": title,
		children: [
			/* @__PURE__ */ jsxs("h2", {
				id: title,
				ref: listHeading,
				tabIndex: -1,
				children: ["Curation suggestions", rows === void 0 ? "" : ` (${rows.length})`]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "bu-curation-said",
				role: "status",
				children: said
			}),
			missed.length > 0 && /* @__PURE__ */ jsxs("p", {
				className: "bu-read-error",
				role: "alert",
				children: [
					missed.join(" "),
					" ",
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "bu-button",
						onClick: () => {
							setMissed([]);
							listHeading.current?.focus();
						},
						children: "Dismiss"
					})
				]
			}),
			error !== void 0 && /* @__PURE__ */ jsxs("p", {
				className: "bu-read-error",
				role: "alert",
				children: [
					"The suggestions could not be read: ",
					error,
					" ",
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "bu-button bu-curation-primary",
						onClick: () => void load().then(() => listHeading.current?.focus()),
						children: "Try again"
					})
				]
			}),
			problems.map((problem) => /* @__PURE__ */ jsx("p", {
				className: "bu-read-error",
				role: "alert",
				children: shortNames(problem)
			}, problem)),
			(rows !== void 0 || error === void 0) && /* @__PURE__ */ jsxs("div", {
				className: "bu-curation",
				"data-showing": selected === void 0 ? "list" : "detail",
				children: [/* @__PURE__ */ jsxs("section", {
					className: "bu-curation-list",
					"aria-label": "Tasks to tidy up",
					children: [
						rows === void 0 && error === void 0 && /* @__PURE__ */ jsx("p", {
							className: "bu-dim",
							role: "status",
							children: "Reading the suggestions…"
						}),
						rows?.length === 0 && /* @__PURE__ */ jsx("p", {
							className: "bu-dim",
							role: "status",
							children: "Nothing to tidy up."
						}),
						kinds.length > 1 && /* @__PURE__ */ jsxs("label", {
							className: "bu-curation-kind",
							children: ["Kind of suggestion", /* @__PURE__ */ jsxs("select", {
								value: chosen,
								onChange: (event) => {
									setKind(event.currentTarget.value);
									setPage(0);
								},
								children: [/* @__PURE__ */ jsxs("option", {
									value: "",
									children: [
										"All kinds (",
										rows?.length,
										")"
									]
								}), kinds.map(([hint, count]) => /* @__PURE__ */ jsxs("option", {
									value: hint,
									children: [
										hint,
										" (",
										count,
										")"
									]
								}, hint))]
							})]
						}),
						/* @__PURE__ */ jsx("ul", {
							className: "bu-curation-rows",
							children: list.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE).map((row) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs("button", {
								type: "button",
								className: "bu-curation-open",
								"aria-current": selected !== void 0 && keyOf(row) === keyOf(selected) ? "true" : void 0,
								onClick: (event) => select(row, event.currentTarget),
								children: [
									/* @__PURE__ */ jsxs("span", {
										className: "bu-id",
										children: ["P", row.issue.priority]
									}),
									" ",
									row.issue.title,
									" ",
									/* @__PURE__ */ jsx("span", {
										className: "bu-id",
										children: row.issue.displayId ?? row.issue.id
									}),
									/* @__PURE__ */ jsx("span", {
										className: "bu-curation-hint",
										children: curationHints(row.issue).join(", ")
									})
								]
							}) }, keyOf(row)))
						}),
						pages > 1 && /* @__PURE__ */ jsxs("div", {
							className: "bu-curation-actions",
							children: [
								/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button",
									disabled: at === 0,
									onClick: () => setPage(at - 1),
									children: "Previous page"
								}),
								/* @__PURE__ */ jsxs("span", {
									"aria-live": "polite",
									children: [
										"Page ",
										at + 1,
										" of ",
										pages
									]
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "bu-button",
									disabled: at + 1 === pages,
									onClick: () => setPage(at + 1),
									children: "Next page"
								})
							]
						})
					]
				}), (selected !== void 0 || list.length > 0) && /* @__PURE__ */ jsx("section", {
					className: "bu-curation-detail",
					"aria-label": "Task to decide",
					children: selected === void 0 ? /* @__PURE__ */ jsx("p", {
						className: "bu-dim",
						children: "Pick a task to see its suggestions."
					}) : /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "bu-button bu-curation-back",
							onClick: () => {
								wanted.current = "";
								visit.current += 1;
								setSelected(void 0);
								requestAnimationFrame(() => {
									(opener.current?.isConnected ? opener : listHeading).current?.focus();
								});
							},
							children: "Back to the list"
						}),
						/* @__PURE__ */ jsx("h3", {
							ref: heading,
							tabIndex: -1,
							children: (detail ?? selected.issue).title
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "bu-dim bu-curation-where",
							children: [
								selected.issue.displayId ?? selected.issue.id,
								", ",
								shortNames(selected.repo),
								href !== void 0 && /* @__PURE__ */ jsxs(Fragment, { children: [" ", /* @__PURE__ */ jsx("a", {
									href,
									children: "Open the task"
								})] })
							]
						}),
						detailError !== void 0 && /* @__PURE__ */ jsxs("p", {
							className: "bu-read-error",
							role: "alert",
							children: ["The task could not be read: ", detailError]
						}),
						detail === void 0 && detailError === void 0 && /* @__PURE__ */ jsx("p", {
							className: "bu-dim",
							role: "status",
							children: "Reading the task…"
						}),
						detail !== void 0 && /* @__PURE__ */ jsx(CurationCard, {
							repo: selected.repo,
							issue: detail,
							source: watched,
							hrefOf: (issue) => issueHref?.({
								repo: selected.repo,
								issue
							}),
							reload: async () => {
								await readDetail(selected);
								await load();
							},
							onRead: (what) => {
								if (wanted.current !== keyOf(selected)) return;
								setSaid(what);
								heading.current?.focus();
							}
						}, keyOf(selected))
					] })
				})]
			})
		]
	});
}
export { CurationRefusal, CurationReview };
