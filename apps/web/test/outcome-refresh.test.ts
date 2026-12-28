// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { useViewRead } from "../client/App.tsx";
import { api, dispatchApi, type ProjectsPayload, type ReviewPayload } from "../client/api.ts";
import { FleetOutcomes } from "../client/outcomes.tsx";
import { ProjectsView } from "../client/projects.tsx";
import { ReviewPage } from "../client/review.tsx";
import type { OutcomesSnapshot } from "../src/outcomes.ts";

const stream = new EventTarget();
vi.stubGlobal(
  "EventSource",
  class {
    addEventListener = stream.addEventListener.bind(stream);
  },
);
vi.stubGlobal("BroadcastChannel", undefined);
afterAll(() => vi.unstubAllGlobals());
const change = () =>
  stream.dispatchEvent(
    new MessageEvent("change", {
      data: JSON.stringify({ stores: [], asOf: "2026-12-28T12:00:00Z" }),
    }),
  );

afterEach(() => vi.useRealTimers());

it("refreshes an open outcome view and ignores an older late response", async () => {
  vi.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  let finishOld: (value: string) => void = () => {};
  const read = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          finishOld = resolve;
        }),
    )
    .mockResolvedValueOnce("recovered");
  const container = document.createElement("div");
  const root = createRoot(container);
  function View() {
    const state = useViewRead<string>(true, "outcomes", read, 60_000);
    return createElement("output", null, state.data ?? "waiting");
  }
  try {
    await act(async () => root.render(createElement(View)));
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(read).toHaveBeenCalledTimes(2);
    expect(container.textContent).toBe("recovered");
    await act(async () => finishOld("stale"));
    expect(container.textContent).toBe("recovered");
    await act(async () => root.unmount());
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(read).toHaveBeenCalledTimes(2);
  } finally {
    container.remove();
  }
});

it("shows recovered reports on the next refresh while the board stays open", async () => {
  vi.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const read = vi
    .fn<() => Promise<OutcomesSnapshot>>()
    .mockResolvedValueOnce({
      state: "ready",
      outcomes: [],
      signals: { state: "unavailable" },
      source_host: "host-a",
      config_fingerprint: "a".repeat(64),
      checked_at: "2026-12-18T10:16:00Z",
    })
    .mockResolvedValueOnce({
      state: "ready",
      source_host: "host-a",
      config_fingerprint: "a".repeat(64),
      checked_at: "2026-12-18T10:16:00Z",
      outcomes: [],
      signals: {
        state: "ready",
        reports: [
          {
            sequence: 1,
            reason: "wip-claim-error",
            subject: "task-1",
            owner: "worker",
            age: 1,
          },
        ],
      },
    });
  const container = document.createElement("div");
  const root = createRoot(container);
  function View() {
    const state = useViewRead(true, "outcomes", read, 60_000);
    return createElement(FleetOutcomes, {
      snapshot: state.data,
      reviewHref: "/review",
    });
  }
  try {
    await act(async () => root.render(createElement(View)));
    expect(container.textContent).toContain("Signal reports unavailable");
    expect(container.textContent).toContain(
      "Readings from host-a. Fleet-wide coverage is unavailable.",
    );
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(container.textContent).toContain("wip-claim-error: task-1");
    expect(container.textContent).toContain("historical reports");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("labels a reading from an unverified configuration", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement("div");
  const root = createRoot(container);
  const snapshot: OutcomesSnapshot = {
    state: "ready",
    source_host: "host-a",
    config_fingerprint: "a".repeat(64),
    checked_at: "2026-12-18T10:16:00Z",
    signals: { state: "unavailable" },
    outcomes: [
      {
        id: "one",
        rank: 1,
        title: "Outcome",
        owner: "team",
        due_date: "2027-01-15",
        measure_command: "measure",
        last_reading: 7,
        latest_reading: {
          at: "2026-12-18T10:00:00Z",
          value: 7,
          met: null,
          config_verified: false,
          slot_verified: false,
          current: false,
        },
        history: [
          {
            at: "2026-12-18T10:00:00Z",
            value: 7,
            met: null,
            config_verified: false,
            slot_verified: false,
            current: false,
          },
        ],
      },
    ],
  };
  try {
    await act(async () =>
      root.render(createElement(FleetOutcomes, { snapshot, reviewHref: "/review" })),
    );
    expect(container.textContent).toContain("Configuration not verified");
    expect(container.textContent).toContain("Not a current-slot reading");
    expect(container.textContent).toContain("(unverified)");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("shows target status only for a current, verified outcome reading", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T10:16:00Z"));
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement("div");
  const root = createRoot(container);
  const reading = {
    at: "2026-12-18T10:15:00Z",
    value: 7,
    met: true as boolean | null,
    config_verified: true,
    slot_verified: true,
    current: true,
  };
  const snapshot: OutcomesSnapshot = {
    state: "ready",
    source_host: "host-a",
    config_fingerprint: "a".repeat(64),
    checked_at: "2026-12-18T10:16:00Z",
    signals: { state: "unavailable" },
    outcomes: [
      {
        id: "one",
        rank: 1,
        title: "Outcome",
        owner: "team",
        due_date: "2027-01-15",
        measure_command: "measure",
        last_reading: 7,
        latest_reading: reading,
      },
    ],
  };
  try {
    for (const [met, current, configVerified, slotVerified, expected] of [
      [true, true, true, true, "Host target met"],
      [false, true, true, true, "Host target not met"],
      [null, true, true, true, "Outcome unverified"],
      [true, false, true, true, "Outcome unverified"],
      [false, false, true, true, "Outcome unverified"],
      [true, true, false, true, "Outcome unverified"],
      [false, true, true, false, "Outcome unverified"],
    ] as const) {
      reading.met = met;
      reading.current = current;
      reading.config_verified = configVerified;
      reading.slot_verified = slotVerified;
      await act(async () =>
        root.render(createElement(FleetOutcomes, { snapshot, reviewHref: "/review" })),
      );
      expect(container.textContent).toContain(expected);
      expect(container.textContent).not.toContain("Outcome met");
      if (!current || !configVerified || !slotVerified || met === null) {
        expect(container.textContent).not.toContain("Host target met");
        expect(container.textContent).not.toContain("Host target not met");
      }
    }
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("expires a current outcome at the slot boundary even if refresh hangs", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T10:29:30Z"));
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement("div");
  const root = createRoot(container);
  const snapshot: OutcomesSnapshot = {
    state: "ready",
    source_host: "host-a",
    config_fingerprint: "a".repeat(64),
    checked_at: "2026-12-18T10:29:30Z",
    signals: { state: "unavailable" },
    outcomes: [
      {
        id: "one",
        rank: 1,
        title: "Outcome",
        owner: "team",
        due_date: "2027-01-15",
        measure_command: "measure",
        last_reading: 7,
        latest_reading: {
          at: "2026-12-18T10:29:00Z",
          value: 7,
          met: true,
          config_verified: true,
          slot_verified: true,
          current: true,
        },
      },
    ],
  };
  try {
    await act(async () =>
      root.render(createElement(FleetOutcomes, { snapshot, reviewHref: "/review" })),
    );
    expect(container.textContent).toContain("Host target met");
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(container.textContent).toContain("Outcome snapshot is stale");
    expect(container.textContent).toContain("Outcome unverified");
    expect(container.textContent).not.toContain("Host target met");
    const staleReading: OutcomesSnapshot = { ...snapshot, checked_at: "2026-12-18T10:30:00Z" };
    await act(async () =>
      root.render(createElement(FleetOutcomes, { snapshot: staleReading, reviewHref: "/review" })),
    );
    expect(container.textContent).toContain("Outcome unverified");
    expect(container.textContent).not.toContain("Host target met");
    const recovered: OutcomesSnapshot = {
      ...staleReading,
      outcomes: staleReading.outcomes.map((outcome) => ({
        ...outcome,
        latest_reading: outcome.latest_reading && {
          ...outcome.latest_reading,
          at: "2026-12-18T10:30:00Z",
        },
      })),
    };
    await act(async () =>
      root.render(createElement(FleetOutcomes, { snapshot: recovered, reviewHref: "/review" })),
    );
    expect(container.textContent).toContain("Host target met");
    await act(async () => vi.advanceTimersByTimeAsync(120_000));
    expect(container.textContent).toContain("Outcome unverified");
    expect(container.textContent).not.toContain("Host target met");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

it("should update Projects from the shared feed, retain its filter on failure and recover without a refresh control", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const payload: ProjectsPayload = {
    asOf: "2026-12-28T12:00:00Z",
    scope: { label: "Example deployment" },
    aggregate: { name: "All stores", views: [] },
    stores: [],
    sources: [],
    resources: [],
    health: [],
  };
  const read = vi
    .fn()
    .mockResolvedValueOnce(payload)
    .mockRejectedValueOnce(new Error("source unavailable"))
    .mockResolvedValueOnce({ ...payload, scope: { label: "Recovered deployment" } });
  const container = document.createElement("div");
  const root = createRoot(container);
  function View() {
    const state = useViewRead<ProjectsPayload>(true, "projects", read);
    return createElement(ProjectsView, {
      data: state.data,
      error: state.error,
      links: { href: () => "/", go: () => {} },
    });
  }
  try {
    await act(async () => root.render(createElement(View)));
    expect(container.textContent).toContain("Example deployment");
    expect(container.textContent).not.toContain("Read again");
    const input = container.querySelector("input");
    expect(input).not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
        input,
        "missing",
      );
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("No store matches the filter");
    await act(async () => {
      change();
    });
    expect(container.textContent).toContain("source unavailable");
    expect(container.textContent).toContain("Example deployment");
    await act(async () => {
      change();
    });
    expect(container.textContent).toContain("Recovered deployment");
    expect(container.textContent).not.toContain("source unavailable");
    expect(input?.value).toBe("missing");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
  const count = read.mock.calls.length;
  await act(async () => {
    change();
  });
  expect(read).toHaveBeenCalledTimes(count);
});

it("should update Review from the shared feed and recover after a failed read without a refresh control", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const payload: ReviewPayload = {
    asOf: "2026-12-28T12:00:00Z",
    held: { state: "unset", message: "Held not configured" },
    options: { state: "unset" },
    tasks: [],
    goals: [],
    failures: [],
    problems: [],
    health: [],
  };
  const review = vi
    .spyOn(dispatchApi, "review")
    .mockResolvedValueOnce(payload)
    .mockRejectedValueOnce(new Error("review unavailable"))
    .mockResolvedValueOnce({ ...payload, problems: ["Recovered review"] });
  const drafts = vi.spyOn(dispatchApi, "drafts").mockResolvedValue({ drafts: [] });
  const curation = vi
    .spyOn(api, "curation")
    .mockResolvedValue({ tasks: [], failures: [], asOf: payload.asOf });
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(ReviewPage, { issueHref: () => undefined })));
    expect(container.textContent).toContain("Held not configured");
    expect(container.textContent).not.toContain("Read again");
    await act(async () => {
      change();
    });
    expect(container.textContent).toContain("review unavailable");
    expect(container.textContent).toContain("Held not configured");
    await act(async () => {
      change();
    });
    expect(container.textContent).toContain("Recovered review");
    expect(container.textContent).not.toContain("review unavailable");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
  const count = review.mock.calls.length;
  await act(async () => {
    change();
  });
  expect(review).toHaveBeenCalledTimes(count);
  review.mockRestore();
  drafts.mockRestore();
  curation.mockRestore();
});
