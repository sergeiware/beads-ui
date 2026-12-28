import type { On, RenderPropsOf } from "claude-code";
import type { Engine } from "claude-code/testing";
import { describe, expect } from "claude-code/testing";

import { clockStamp, RASTER_COLORS, RASTER_DEFAULT_COLOR } from "../core/src/index.js";
import list from "../core/test/fixtures/bd-list-all-brief.json.js";
import { PANE_ID, PLUGIN_NAME } from "./register.js";
import { test } from "./tests/kit.js";
import { ME, MINE } from "./tests/mine.js";
import { overflows } from "./tests/width.js";
import {
  exit,
  ok,
  PANE_PROPS,
  SESSION,
  SHOW,
  START_MS,
  STORE_LIST,
  timelineList,
  VIEWPORT,
  type WorldOptions,
  world,
} from "./tests/world.js";

/** The day of the pane's read in the host's own time zone, which starts the axis. */
const TODAY = clockStamp(START_MS, new Date(START_MS).getTimezoneOffset()).slice(0, 10);

type PaneProps = RenderPropsOf["Pane"];
type Surface = "terminal" | "desktop" | "vscode";

const rows = JSON.parse(list) as Record<string, unknown>[];
const DUE: Readonly<Record<string, string>> = {
  "BU-mg2": "2026-12-15T00:00:00Z",
  "BU-mg2.3": "2026-11-02T00:00:00Z",
  "BU-mg2.5": "2026-11-20T00:00:00Z",
};
const SPRINT = {
  ...(rows.find((row) => row.id === "BU-mg2.5") ?? {}),
  id: "BU-ms7",
  title: "Sprint 7",
  issue_type: "milestone",
  metadata: {},
  labels: [],
  due_at: "2026-11-09T00:00:00Z",
};
const DATED_STORE = [
  ...rows.map((row) => {
    const due = DUE[String(row.id)];
    return due === undefined ? row : { ...row, due_at: due };
  }),
  SPRINT,
];
/** By due date: BU-mg2.3, then Sprint 7, then BU-mg2.5, then BU-mg2. */
const DATED_ORDER = ["BU-mg2.3", "BU-ms7", "BU-mg2.5", "BU-mg2"];
const UNDATED = ["BU-mg2.4", "BU-mg2.8", "BU-mg2.9", "BU-mg2.10", "BU-mg2.11", "BU-mg2.12"];

const FIRSTMATE = "ops-vm-firstmate-1";

const storeOf = (store: readonly unknown[], session = FIRSTMATE): WorldOptions => ({
  ...MINE,
  env: { HOME: "/home/me", CLAUDE_CODE_TASK_LIST_ID: session },
  script: (key) => (key === STORE_LIST ? ok(JSON.stringify(store)) : undefined),
});

async function openTimeline(
  $: Engine,
  on: On,
  surface: Surface,
  options: WorldOptions = storeOf(DATED_STORE),
  props: Partial<PaneProps> = {},
) {
  const w = world(on, options);
  await $.session.start(SESSION);
  await $.command.run(SHOW);
  await w.clock.settle();
  const ui = await $.ui.mount({
    plugin: PLUGIN_NAME,
    surface,
    component: "Pane",
    props: { ...PANE_PROPS, ...props },
    requestId: PANE_ID,
    viewport: { ...VIEWPORT, columns: Math.max(VIEWPORT.columns, (props.bodyColumns ?? 0) * 2) },
  });
  await ui.press({ key: "tab:timeline" });
  return { w, ui };
}

type Mounted = Awaited<ReturnType<typeof openTimeline>>["ui"];

const keysOf = async (ui: Mounted, prefix: string, type?: string) =>
  (await ui.findAll(type === undefined ? {} : { type }))
    .map((element) => element.key ?? "")
    .filter((key) => key.startsWith(prefix));

const idsOf = (keys: readonly string[], prefix: string) =>
  keys.map((key) => key.slice(prefix.length));

/** A Raster's cells, three little-endian 32-bit numbers a cell. */
const decode = (cells: string): number[][] => {
  const bytes = Uint8Array.from(atob(cells), (char) => char.charCodeAt(0));
  const words = new DataView(bytes.buffer);
  return Array.from({ length: bytes.length / 12 }, (_, i) => [
    words.getUint32(i * 12, true),
    words.getUint32(i * 12 + 4, true),
    words.getUint32(i * 12 + 8, true),
  ]);
};

const filledOf = (cells: string) =>
  decode(cells).filter(([, , background]) => background !== RASTER_DEFAULT_COLOR).length;

describe("the Timeline view (T-2B.9)", () => {
  test("should place the store's epics and milestone issues by due date as Raster bars in the terminal", async ($, on) => {
    const { ui } = await openTimeline($, on, "terminal");

    const bars = await keysOf(ui, "timeline-bar:", "Raster");
    expect(idsOf(bars, "timeline-bar:")).toEqual(DATED_ORDER);
    const filled: number[] = [];
    for (const key of bars) {
      const bar = await ui.find({ key });
      const cells = String(bar?.props.cells);
      expect(bar?.props.rows).toBe(1);
      expect(decode(cells)).toHaveLength(Number(bar?.props.columns));
      filled.push(filledOf(cells));
    }
    expect([...filled].sort((a, b) => a - b)).toEqual(filled);
    expect(filled[filled.length - 1]).toBe(
      Number((await ui.find({ key: bars[0] ?? "" }))?.props.columns),
    );
    const wip = decode(String((await ui.find({ key: "timeline-bar:BU-mg2.3" }))?.props.cells));
    expect(wip[0]?.[2]).toBe(RASTER_COLORS.wip);
    const open = decode(String((await ui.find({ key: "timeline-bar:BU-ms7" }))?.props.cells));
    expect(open[0]?.[2]).toBe(RASTER_COLORS.active);
    expect((await ui.find({ key: "timeline-row:BU-ms7" }))?.text).toContain("Sprint 7");
    expect((await ui.find({ key: "timeline-row:BU-ms7" }))?.text).toContain("2026-11-09");
    expect((await ui.find({ key: "timeline-axis" }))?.text).toBe(`${TODAY} to 2026-12-15`);
  });

  for (const surface of ["desktop", "vscode"] as const) {
    test(`should draw a Text row of due date and label for each item in ${surface}, with no Raster`, async ($, on) => {
      const { ui } = await openTimeline($, on, surface);

      expect(await ui.findAll({ type: "Raster" })).toEqual([]);
      const rowsDrawn = await keysOf(ui, "timeline-row:");
      expect(idsOf(rowsDrawn, "timeline-row:")).toEqual(DATED_ORDER);
      expect((await ui.find({ key: "timeline:BU-ms7" }))?.props.label).toBe("2026-11-09 Sprint 7");
      expect((await ui.find({ key: "timeline:BU-mg2.3" }))?.props.label).toBe(
        "2026-11-02 BU-magist-claude-code-aeyb",
      );
    });
  }

  for (const surface of ["terminal", "vscode"] as const) {
    test(`should list the epics with no due date apart, after the dated ones, in ${surface}`, async ($, on) => {
      const { ui } = await openTimeline($, on, surface);

      const buttons = idsOf(await keysOf(ui, "timeline:", "Button"), "timeline:");
      expect(buttons.slice(0, DATED_ORDER.length)).toEqual(DATED_ORDER);
      expect([...buttons.slice(DATED_ORDER.length)].sort()).toEqual([...UNDATED].sort());
      expect((await ui.find({ key: "timeline-undated" }))?.text).toMatch(/^No due date \(6\)/);
      for (const id of UNDATED) {
        expect(await ui.find({ key: `timeline-bar:${id}` })).toBeUndefined();
      }
      expect((await ui.find({ key: "timeline-count" }))?.text).toBe(
        "10 epics and milestones: 4 with a due date, 6 without",
      );
    });
  }

  test("should draw its empty state and the undated list when no epic or milestone has a due date", async ($, on) => {
    const { ui } = await openTimeline($, on, "terminal", storeOf(rows));

    expect((await ui.find({ key: "timeline-empty" }))?.text).toBe(
      "No epic or milestone has a due date: set one with its Due field.",
    );
    expect(await ui.findAll({ type: "Raster" })).toEqual([]);
    expect((await keysOf(ui, "timeline:", "Button")).length).toBe(9);
    expect((await ui.find({ key: "timeline-undated" }))?.text).toMatch(/^No due date \(9\)/);
  });

  test("should say the store holds no epic or milestone when it has none", async ($, on) => {
    const tasks = rows.filter((row) => row.issue_type !== "epic");
    const { ui } = await openTimeline($, on, "vscode", storeOf(tasks));

    expect((await ui.find({ key: "timeline-empty" }))?.text).toBe(
      "The store holds no epic or milestone.",
    );
    expect((await ui.find({ key: "timeline-undated" }))?.text).toMatch(/^No due date \(0\)/);
  });

  const WIDTHS = [40, 48, 64, 72, 80, 120];
  for (const surface of ["terminal", "vscode"] as const) {
    for (const columns of WIDTHS) {
      test(`should draw no line past ${columns} columns in ${surface}`, async ($, on) => {
        const long = [
          ...DATED_STORE,
          {
            ...SPRINT,
            id: "BU-ms8",
            title:
              "Sprint 8 with a title long enough to pass the widest pane this test draws at all",
            due_at: "2026-11-30T00:00:00Z",
          },
        ];
        const { ui } = await openTimeline($, on, surface, storeOf(long), { bodyColumns: columns });

        expect(await ui.find({ key: "timeline-row:BU-ms8" })).toBeDefined();
        expect(overflows(await ui.drawn(), columns)).toEqual([]);
      });
    }
  }

  test("should put each label beside its bar in a wide pane and above it in a narrow one", async ($, on) => {
    const wide = await openTimeline($, on, "terminal", storeOf(DATED_STORE), { bodyColumns: 120 });
    expect((await wide.ui.find({ key: "timeline-row:BU-ms7" }))?.props.flexDirection).toBe("row");

    await wide.ui.redraw({ ...PANE_PROPS, bodyColumns: 48 });
    expect((await wide.ui.find({ key: "timeline-row:BU-ms7" }))?.props.flexDirection).toBe(
      "column",
    );
    expect(await wide.ui.find({ key: "timeline-bar:BU-ms7" })).toBeDefined();
  });
});

describe("reaching the Timeline and its items (T-2B.9)", () => {
  test("should open the Timeline with 5 from the nav, drawn live and not planned", async ($, on) => {
    const { ui } = await openTimeline($, on, "vscode");

    const entry = await ui.find({ key: "tab:timeline" });
    expect(entry?.props.hotkey).toBe("5");
    expect(entry?.props.dimColor).toBeUndefined();
    expect(await ui.find({ key: "timeline" })).toBeDefined();
    expect(await ui.find({ key: "notice" })).toBeUndefined();
  });

  test("should open an item's detail when its row is pressed, as Enter on the Tasks view does", async ($, on) => {
    const { w, ui } = await openTimeline($, on, "terminal");

    await ui.press({ key: "timeline:BU-mg2.3" });
    await w.clock.settle();

    expect(w.keys()).toContain("bd show BU-mg2.3");
    expect((await ui.find({ key: "detail-heading" }))?.text).toMatch(
      /^BU-magist-claude-code-aeyb /,
    );
  });

  test("should open the focused item's detail with d, and an undated one's too", async ($, on) => {
    const { w, ui } = await openTimeline($, on, "vscode");

    await $.ui.focus({
      component: "Pane",
      requestId: PANE_ID,
      plugin: PLUGIN_NAME,
      element: "timeline:BU-mg2.4",
      origin: { kind: "person" },
    } as never);
    await ui.press({ key: "detail" });
    await w.clock.settle();

    expect(w.keys()).toContain("bd show BU-mg2.4");
  });

  test("should keep the Timeline open across a pane reopen", async ($, on) => {
    const { w } = await openTimeline($, on, "vscode");
    await w.clock.settle();

    expect((w.store.get("view") as { view?: string } | undefined)?.view).toBe("timeline");
  });
});

/** The person's Tab or arrow onto an element, as the engine raises it. */
const focusOn = ($: Engine, element: string) =>
  $.ui.focus({
    component: "Pane",
    requestId: PANE_ID,
    plugin: PLUGIN_NAME,
    element,
    origin: { kind: "person" },
  } as never);

const timelineIds = async (ui: Mounted) =>
  idsOf(await keysOf(ui, "timeline:", "Button"), "timeline:");

describe("the Timeline's scope (BU-magist-timeline-dety N-1, D-29)", () => {
  const OWN = ["BU-mg2.3", "BU-ms7"];
  const owned = DATED_STORE.map((row) => ({
    ...row,
    assignee: OWN.includes(String(row.id)) ? ME : "ops-vm-4",
  }));

  test("should list only a non-firstmate session's own epics and milestones, and every owner's after a", async ($, on) => {
    const { ui } = await openTimeline($, on, "vscode", storeOf(owned, ME));

    expect(await timelineIds(ui)).toEqual(OWN);
    expect((await ui.find({ key: "timeline-count" }))?.text).toBe(
      "2 epics and milestones: 2 with a due date, 0 without",
    );

    await ui.press({ key: "scope" });

    const all = await timelineIds(ui);
    expect(all.slice(0, DATED_ORDER.length)).toEqual(DATED_ORDER);
    expect([...all.slice(DATED_ORDER.length)].sort()).toEqual([...UNDATED].sort());
  });

  test("should open a firstmate's Timeline on every owner's epics and milestones", async ($, on) => {
    const { ui } = await openTimeline($, on, "vscode", storeOf(owned, FIRSTMATE));

    expect(await timelineIds(ui)).toHaveLength(DATED_ORDER.length + UNDATED.length);
  });
});

describe("the Timeline's own read (BU-magist-timeline-dety N-2)", () => {
  const [first] = rows;
  const newer = Array.from({ length: 30 }, (_, i) => ({
    ...first,
    id: `BU-done${i}`,
    issue_type: "task",
    status: "closed",
    closed_at: new Date(Date.UTC(2026, 9, 1) + i * 3_600_000).toISOString(),
  }));
  const OLD_EPIC = {
    ...(rows.find((row) => row.id === "BU-mg2.4") ?? {}),
    id: "BU-old",
    title: "an epic closed long ago",
    metadata: {},
    labels: [],
    status: "closed",
    closed_at: "2026-02-01T00:00:00Z",
    due_at: "2026-02-15T00:00:00Z",
  };
  const OLD_MILESTONE = {
    ...SPRINT,
    id: "BU-ms1",
    title: "Sprint 1",
    status: "closed",
    closed_at: "2026-03-01T00:00:00Z",
  };

  test("should draw a closed epic and milestone older than the 25 newest closed issues", async ($, on) => {
    const store = [...DATED_STORE, ...newer, OLD_EPIC, OLD_MILESTONE];
    const { w, ui } = await openTimeline($, on, "vscode", storeOf(store));
    await w.clock.settle();

    expect(w.keys()).toContain(timelineList("epic"));
    expect(w.keys()).toContain(timelineList("milestone"));
    expect((await ui.find({ key: "timeline:BU-old" }))?.props.label).toBe(
      "2026-02-15 an epic closed long ago",
    );
    expect(await ui.find({ key: "timeline:BU-ms1" })).toBeDefined();
    expect((await ui.find({ key: "timeline-axis" }))?.text).toBe("2026-02-15 to 2026-12-15");
  });

  test("should read the closed epics when the pane reopens on the Timeline kept from before", async ($, on) => {
    const store = [...DATED_STORE, ...newer, OLD_EPIC];
    const w = world(on, { ...storeOf(store), stored: { view: { view: "timeline" } } });
    await $.session.start(SESSION);
    await $.command.run(SHOW);
    await w.clock.settle();
    const ui = await $.ui.mount({
      plugin: PLUGIN_NAME,
      surface: "vscode",
      component: "Pane",
      props: PANE_PROPS,
      requestId: PANE_ID,
      viewport: VIEWPORT,
    });

    expect(await ui.find({ key: "timeline:BU-old" })).toBeDefined();
  });

  test("should say so and still draw the board's epics when its own read fails", async ($, on) => {
    const store = [...DATED_STORE, ...newer, OLD_EPIC];
    const failing = storeOf(store);
    const { ui } = await openTimeline($, on, "vscode", {
      ...failing,
      script: (key, argv, cwd) =>
        key === timelineList("epic")
          ? exit(1, "Error: database locked")
          : failing.script?.(key, argv, cwd),
    });

    expect((await ui.find({ key: "notice" }))?.text).toMatch(
      /^The Timeline shows only the newest closed epics and milestones: bd list --type epic failed \(exit 1\): Error: database locked/,
    );
    expect(await ui.find({ key: "timeline:BU-old" })).toBeUndefined();
    expect((await timelineIds(ui)).slice(0, DATED_ORDER.length)).toEqual(DATED_ORDER);
  });
});

describe("the Timeline's row window (BU-magist-timeline-dety N-3, A005)", () => {
  const [first] = rows;
  const EPICS = Array.from({ length: 300 }, (_, i) => ({
    ...first,
    id: `BU-ep${i}`,
    issue_type: "epic",
    status: "open",
    title: `epic number ${i} with a title long enough to fill the whole of a wide row and more`,
    metadata: {},
    labels: [],
    due_at: new Date(Date.UTC(2026, 10, 1) + i * 86_400_000).toISOString(),
  }));

  test(
    "should keep a Timeline of 300 dated epics under the drawing limit and reach the last one by stepping down",
    { timeoutMs: 120_000 },
    async ($, on) => {
      const { ui } = await openTimeline($, on, "terminal", storeOf(EPICS));
      let largest = 0;

      for (let i = 0; i < EPICS.length; i++) {
        const drawn = await timelineIds(ui);
        largest = Math.max(largest, JSON.stringify(await ui.drawn()).length);
        expect(drawn).toContain(`BU-ep${i}`);
        expect(drawn.length).toBeLessThanOrEqual(PANE_PROPS.scroll.bodyRows);
        await focusOn($, `timeline:BU-ep${i}`);
      }

      expect(largest).toBeLessThan(100_000);
      expect((await ui.find({ key: "timeline-above" }))?.text).toMatch(/^⇡ \d+ above$/);
      expect((await ui.find({ key: "timeline-count" }))?.text).toBe(
        "300 epics and milestones: 300 with a due date, 0 without",
      );
    },
  );

  test("should draw fewer Timeline rows in a shorter pane and say how many are below", async ($, on) => {
    const { ui } = await openTimeline($, on, "vscode", storeOf(EPICS));
    const tall = (await timelineIds(ui)).length;

    await ui.redraw({ ...PANE_PROPS, scroll: { offset: 0, bodyRows: 14 } });

    const short = (await timelineIds(ui)).length;
    expect(short).toBeGreaterThan(0);
    expect(short).toBeLessThan(tall);
    expect((await ui.find({ key: "timeline-below" }))?.text).toBe(`⇣ ${300 - short} below`);
  });
});

const TMUX_PASSTHROUGH = "tmux show-options -gv allow-passthrough";
const TMUX_TERMTYPE = "tmux display-message -p #{client_termtype}";
const ALT = `Picture: 4 due ${TODAY} to 2026-12-15, today ${TODAY}`;
const IN_TMUX = { TERM: "tmux-256color", TERM_PROGRAM: "tmux", TMUX: "/tmp/tmux-1000/default,1,0" };

/** The dated store, seen from a terminal whose env is `env`, tmux answering from `tmux`. */
const pictured = (
  env: Readonly<Record<string, string>>,
  tmux: Readonly<Record<string, string>> = {},
): WorldOptions => {
  const base = storeOf(DATED_STORE);
  return {
    ...base,
    env: { ...base.env, ...env },
    script: (key, argv, cwd) => {
      const answer = tmux[key];
      return answer === undefined ? base.script?.(key, argv, cwd) : ok(`${answer}\n`);
    },
  };
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe("the Timeline's picture (T-2C.13)", () => {
  test("should draw an Image of the dated items on a terminal that draws pictures, with its alt text", async ($, on) => {
    const { ui } = await openTimeline($, on, "terminal", pictured({ TERM: "xterm-kitty" }));

    const image = await ui.find({ type: "Image" });
    expect(image?.key).toBe("timeline-picture");
    const source = image?.props.source as { png?: string };
    const bytes = Uint8Array.from(atob(String(source.png)), (char) => char.charCodeAt(0));
    expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(image?.props.rows).toBe(DATED_ORDER.length);
    expect(Number(image?.props.columns)).toBeLessThanOrEqual(PANE_PROPS.bodyColumns);
    expect(image?.props.alt).toBe(ALT);
    expect(await ui.findAll({ type: "Svg" })).toEqual([]);
    expect(await keysOf(ui, "timeline-bar:", "Raster")).toHaveLength(DATED_ORDER.length);
  });

  test("should draw the alt text and no Image inside tmux with allow-passthrough off, and not ask for the outer terminal", async ($, on) => {
    const { w, ui } = await openTimeline(
      $,
      on,
      "terminal",
      pictured(IN_TMUX, { [TMUX_PASSTHROUGH]: "off", [TMUX_TERMTYPE]: "kitty(0.35.2)" }),
    );

    expect(await ui.findAll({ type: "Image" })).toEqual([]);
    expect((await ui.find({ key: "timeline-picture" }))?.text).toBe(ALT);
    expect(w.keys()).toContain(TMUX_PASSTHROUGH);
    expect(w.keys()).not.toContain(TMUX_TERMTYPE);
  });

  test("should draw an Image inside tmux with allow-passthrough on and kitty outside it", async ($, on) => {
    const { ui } = await openTimeline(
      $,
      on,
      "terminal",
      pictured(IN_TMUX, { [TMUX_PASSTHROUGH]: "on", [TMUX_TERMTYPE]: "kitty(0.35.2)" }),
    );

    expect((await ui.find({ type: "Image" }))?.key).toBe("timeline-picture");
  });

  test("should draw the alt text on a terminal that names no picture support", async ($, on) => {
    const { ui } = await openTimeline($, on, "terminal", pictured({ TERM: "xterm-256color" }));

    expect(await ui.findAll({ type: "Image" })).toEqual([]);
    expect((await ui.find({ key: "timeline-picture" }))?.text).toBe(ALT);
  });

  for (const surface of ["desktop", "vscode"] as const) {
    test(`should draw an Svg with a hover title on each bar in ${surface}`, async ($, on) => {
      const { ui } = await openTimeline($, on, surface, pictured({ TERM: "xterm-kitty" }));

      const svg = await ui.find({ type: "Svg" });
      expect(svg?.props.isInteractive).toBe(true);
      expect(svg?.props.alt).toBe(ALT);
      const source = String(svg?.props.source);
      expect(source.match(/<rect /g)).toHaveLength(DATED_ORDER.length);
      expect(source).toContain("<title>Sprint 7 due 2026-11-09</title>");
      expect(await ui.findAll({ type: "Image" })).toEqual([]);
    });
  }

  test("should draw no picture when no epic or milestone has a due date", async ($, on) => {
    const { ui } = await openTimeline($, on, "terminal", {
      ...storeOf(rows),
      env: { HOME: "/home/me", CLAUDE_CODE_TASK_LIST_ID: FIRSTMATE, TERM: "xterm-kitty" },
    });

    expect(await ui.find({ key: "timeline-picture" })).toBeUndefined();
  });
});
