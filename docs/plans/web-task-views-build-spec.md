---
title: "Web task views: build spec for speed, correctness and missing basics"
category: plan
tags: [plan, web-app, board, backlog, performance, live-updates, search, usability]
status: draft
template_version: "plan-1.0.0"
---

<!-- doc:region name="overview" kind="replaceable" -->

# Web task views: build spec for speed, correctness and missing basics

**Status:** DRAFT

**Created:** 2026-12-24

**Base:** `396db83` on `main`. Every line reference below is to that commit.

The request behind this plan came through a private channel and is not reproduced in this public repository. Its scope here is the web app in `apps/web` and its shared components in `packages/web-ui`.

## Table of Contents

- [Summary for a wide audience](#summary-for-a-wide-audience)
- [Overview](#overview)
- [What is wrong, ranked](#what-is-wrong-ranked)
- [Work in flight that this plan leaves alone](#work-in-flight-that-this-plan-leaves-alone)
- [Options and prior art](#options-and-prior-art)
- [Rules for every task](#rules-for-every-task)
- [Task Breakdown](#task-breakdown)
  - [T-01: One component per view, and no work for views that are not open](#t-01-one-component-per-view-and-no-work-for-views-that-are-not-open)
  - [T-02: One unreadable store must not stop the others](#t-02-one-unreadable-store-must-not-stop-the-others)
  - [T-03: Page the Backlog and the sprint list](#t-03-page-the-backlog-and-the-sprint-list)
  - [T-04: Command palette on a large store](#t-04-command-palette-on-a-large-store)
  - [T-05: TanStack Query for every read](#t-05-tanstack-query-for-every-read)
  - [T-06: Read the board only where it is shown](#t-06-read-the-board-only-where-it-is-shown)
  - [T-07: Forget only the store that was written](#t-07-forget-only-the-store-that-was-written)
  - [T-08: Search and filters on Board, Backlog and Sprints](#t-08-search-and-filters-on-board-backlog-and-sprints)
  - [T-09: A task page you can work from](#t-09-a-task-page-you-can-work-from)
  - [T-10: Create a task](#t-10-create-a-task)
  - [T-11: Reorder controls that do what they say](#t-11-reorder-controls-that-do-what-they-say)
  - [T-12: Labels and states that tell the truth](#t-12-labels-and-states-that-tell-the-truth)
  - [T-13: The live browser pass](#t-13-the-live-browser-pass)
- [Batch Plan](#batch-plan)
- [Checks that need a live browser](#checks-that-need-a-live-browser)
- [Risks and mitigations](#risks-and-mitigations)
- [Decisions](#decisions)
  - [Decision Summary](#decision-summary)
  - [Decision Details](#decision-details)
  - [D-1: What a reorder does among cards that have no rank](#d-1)
  - [D-2: Where the Board filters live](#d-2)
  - [D-3: How long lists are drawn](#d-3)
- [Open Questions](#open-questions)
- [Approval Log](#approval-log)

## Summary for a wide audience

The web app shows tasks from one or many Beads stores. On a large store it is slow, because each update redoes the work of every view, including the closed ones. One store that cannot be read also stops live updates for all the others. People cannot search the Board, create a task, or change much on a task's own page. This plan fixes those things in thirteen tasks, with the slowest and most misleading problems first.

## Overview

Needs the owner: none. The three decisions below follow choices the designs already record.

This is not a new sub-system. It extends the web app that [beads-ui-web-app-design.md](../designs/beads-ui-web-app-design.md) describes and finishes step 3 of the D-10 implementation correction in [beads-ui-design.md](../designs/beads-ui-design.md), which already names TanStack Query as the replacement for the hand-written fetching.

The findings come from reading the client and the server. No browser was opened. Where a finding depends on how something looks or feels, [Checks that need a live browser](#checks-that-need-a-live-browser) says what to look at before and after.

Two findings were also measured by running the view models in Node on generated issues. The host was heavily loaded (load average about 125), so the absolute times are too high. The comparison between the two methods in the same run is the useful part.

| Work at 8,005 issues (6,634 of them open) | Run 1 | Run 2 |
|---|---|---|
| `boardView` | 407 ms | 203 ms |
| `backlogView` | 125 ms | 77 ms |
| `backlogRows`: `issues.find` once per row (`App.tsx:959`) | 1,580 ms | 894 ms |
| The same rows through a `Map` | 5 ms | 2 ms |
| `sprintView` | 253 ms | 133 ms |

8,005 is the number of cards PR #224 reported on a real board.

## What is wrong, ranked

The order weighs how many people meet the problem, how badly it misleads or blocks them, and how sure the evidence is. "Code" means the fault follows from the source. "Measured" means it was also reproduced outside a browser.

| # | What a person sees | Cause | Evidence | Task |
|---|---|---|---|---|
| 1 | One broken store marks every store stale. The service also reports itself unhealthy, and `webapp.toml` declares a restart after three failed checks. | `#readHeads` returns a failure when any single head fails (`heads-feed.ts:399`). `#fail` then drops every kept read, `cacheKey` returns nothing while stale (`:173`), so every board read goes back to `bd`. `healthy()` is false while the feed is stale (`portal.ts:46`). | Code | T-02 |
| 2 | The page freezes on each live update, on any view, when the store is large. | `App` builds the Board, Backlog, Sprint and sprint-board models on every board change, whichever view is open (`App.tsx:836-966`). `backlogRows` searches the whole list once per row. | Measured | T-01 |
| 3 | After switching store, the old store's tasks stay on screen under the new store's name. If the new read fails, they stay for good. | `useBoard` never clears its state when `store` changes, and `load-failed` keeps the last issues (`App.tsx:252-321`, `views/board.ts:114`). `useViewRead` keeps `data` when its `key` changes (`App.tsx:627`), so Roadmap, Analytics and Sessions do the same. | Code | T-05 |
| 4 | Backlog, and the sprint list, are very slow on a large store. | They draw every row, each with two selects, an owner menu and a move menu (`Backlog.tsx:212`, `App.tsx:1293`). Board and Queue were paged in PRs #224, #226 and #229. These two were not. | Code | T-03 |
| 5 | There is no way to search or narrow the Board, Backlog or Sprints. | `boardView` gets no filter, and `backlogView` gets `EMPTY_FILTER_STATE` (`App.tsx:836-855`). | Code | T-08 |
| 6 | A task's own page goes out of date while it is open, shows nothing while it loads, and lets you change only the owner. | `useIssue` listens to neither the feed nor `REFRESH_EVENT` (`App.tsx:549-599`). `IssueDetail` returns an empty `article` while loading (`IssueDetail.tsx:56`). | Code | T-05, T-09 |
| 7 | Opening a task forgets which store you were in. "Board" then opens all stores. | `listStore` is undefined on the issue route (`App.tsx:751`), so every sidebar link loses its store and the page reads every open store. | Code | T-06, T-09 |
| 8 | A card dropped or moved "one place" can jump to the top of its column. "Down one place" can move it up. | An unranked card lands at the end of the ranked cards (`rank.ts:218-232`). In a column with no ranks, the fourth card moved down one place became the first. | Measured | T-11 |
| 9 | You cannot create a task. | `createRoute` is reachable only with the MCP token (`routes.ts:719`), and the client has no form. | Code | T-10 |
| 10 | Every view waits on, and refetches, the full list of every store. | `useBoard` runs for every route (`App.tsx:770`). Each `change` event reloads it, though the event names the stores that moved (`App.tsx:302-309`). | Code | T-05, T-06 |
| 11 | A change can appear, vanish and come back. | Overlapping board reads are not ordered. A read that started before a write can finish after it and overwrite it (`App.tsx:276-297`). | Code | T-05 |
| 12 | Reads are often slow after unrelated activity. | Any POST clears every store's kept reads, twice, including receipts that touch no store (`app.ts:172`, `:187`). The Queue view skips the kept reads altogether (`queue-view.ts:94`) and is sent uncompressed (`app.ts:209`). | Code | T-07 |
| 13 | Roadmap, Analytics and Sessions say "Reading the store..." forever when several stores are open. | The read is switched off until a store is chosen, but `ReadState` treats "no data, no error" as reading (`App.tsx:722`). Before the board read names the stores, the page may first send a request the server must refuse. | Code | T-12 |
| 14 | The palette can draw thousands of results, and the highlighted one can leave the visible area. Pasting the id of an older task finds nothing. | No result limit and no scroll to the active option (`CommandPalette.tsx:73-143`). It searches only loaded issues. | Code | T-04 |
| 15 | The closed column says 25 when thousands are closed. | The read takes the newest 25 closed tasks per store (`argv.ts:20-42`), and the header prints that count as a total. | Code | T-12 |
| 16 | A task whose status the store does not list disappears from the Board. | Core returns it in `unplaced`, documented as "never dropped silently" (`columns.ts:17`). `Board.tsx` never draws `unplaced`. | Code | T-12 |

## Work in flight that this plan leaves alone

Checked on 2026-12-24. The two open pull requests, #217 and #225, each change one line of merge-queue configuration. No task here touches that file.

Two unmerged branches are also being worked on:

- A faster local start and edit loop, with browser specs chosen by the files a push changes. It touches `apps/web/dev/`, `apps/web/e2e/selection.json`, `scripts/select-e2e.mjs`, `turbo.json`, `.pre-commit-config.yaml` and `CONTRIBUTING.md`. Once it merges, each new browser spec below needs its entry in `selection.json`.
- Changes to the review list in the Claude Code mod, under `plugins/beads-ui`. No task here edits that directory.

Three designs hold planned work that this spec does not repeat: the mobile review feed, epic progress and goals in the fleet steering slices, and the rest of the responsive shell.

## Options and prior art

[beads-ui-task-manager-landscape.md](../research/beads-ui-task-manager-landscape.md) compares whole task managers. The question here is narrower: what to adopt for each gap.

| Gap | Adopt | Build here | Choice |
|---|---|---|---|
| Keyed, ordered, shared reads | TanStack Query (open source) covers findings 3, 6, 10 and 11 | Extend `useBoard`, `useViewRead` and `useIssue`, and keep three hand caches correct | Adopt. D-10 already chose it |
| Long lists | TanStack Virtual (open source) | The "Show more" button that Board and Queue use | See [D-3](#d-3) |
| Filter bar | A hosted or paid filter component would need the task data or a new design system | Native controls and a pure matcher over data the page already has | Build. It is small, and the Queue view sets the pattern |
| Creating a task | The core already has a quick-add parser and the server a create handler | A dialog | Extend both |

## Rules for every task

- Keep the current class names, `data-*` attributes and accessible names unless the task changes them. The browser suite selects on them.
- Do not edit `plugins/beads-ui/**`. A shipped change there forces a plugin version bump and collides with the mod work in flight. New pure logic goes in `packages/web-ui/src`.
- Put behaviour tests at the component or route a person or caller uses. Add a function-level test only where a task names one.
- Every new browser test title goes in `apps/web/e2e/harness/journey-inventory.ts`.
- Update the matching part of `docs/procedures/web-run.md` in the same change when a route, a setting or a visible control changes.
- For each visible change, use the running app, reach every state the task names, commit a screenshot of each state at 1280 px and 390 px, and have someone who did not build it judge them.

<!-- /doc:region name="overview" -->

<!-- doc:region name="task_breakdown" kind="replaceable" -->

## Task Breakdown

### T-01: One component per view, and no work for views that are not open

**Size:** M
**Batch:** 1

`App.tsx` is 1,501 lines, and most later tasks need to edit it. Splitting it first removes the hidden work and lets those tasks run side by side.

**Files created** in `apps/web/client/`:

- `route.ts`: `VIEWS`, `Route`, `routeOf`, `hrefOf`, `withStore`, `queryParam`, `withParam` and `useRoute`, moved as they are.
- `view-read.ts`: `useViewRead` and `ReadState`, moved as they are.
- `board-data.ts`: `useBoard`, `keyed`, `sprintOf` and `describeRefusal`.
- `views/BoardPage.tsx`, `BacklogPage.tsx`, `SprintsPage.tsx`, `QueuePage.tsx`, `RoadmapPage.tsx`, `AnalyticsPage.tsx`, `SessionsPage.tsx`, `IssuePage.tsx` and `HeldPage.tsx`.

**Files modified:** `apps/web/client/App.tsx`, and the one import in `apps/web/test/outcome-refresh.test.ts`.

**Change:**

- Each page component owns the models only it draws. `boardView` moves to `BoardPage`, `backlogView` and `backlogRows` to `BacklogPage`, and `sprintView` with the sprint board to `SprintsPage`.
- `useBoard` returns `issueById: ReadonlyMap<string, Issue>`, built once per issue list. Replace every `state.issues.find(...)` in a render path with it: `issueOf`, `backlogRows`, `sprintTargets` and `selected`.
- `App` still needs `asOf`, `errorLine` and the status names. Read them without building the cards. The simplest way is `boardView({ ...state, issues: [] }, options)`, which gives all three at almost no cost.
- Build the palette's per-issue commands only while the palette is open.
- `App` keeps the shell, the route, the close dialog, the palette and the banners.

**Existing behaviours to preserve:** each view's URL and query, focus on the destination heading, the close dialog closing when the store changes, the palette acting on the selected card, and weeks, sprint and sprint mode surviving a visit to another view. Keep those last three in `App`, or they reset when their page unmounts.

**Acceptance criteria:**

- [ ] While Review, Queue, Projects or an issue is open, a board update shall not call `backlogView` or `sprintView`, nor `boardView` with any issue. Test by spying on `@beads-ui/core` around a rendered `App`.
- [ ] When the Backlog renders 5,000 open issues, building its rows shall look up each issue at most once. Test by counting reads through a proxied issue list, not by a time limit.
- [ ] While the palette is closed, `App` shall build no per-issue command.
- [ ] When a user leaves Analytics with 26 weeks chosen and comes back, the control shall still say 26.
- [ ] If the board read fails on first load, then the banner shall name the failure and the Board shall not say "Loading board". Today it keeps saying so under the banner, because `loading` means "never loaded" (`Board.tsx:357`).
- [ ] The Vitest and browser suites shall pass with no assertion changed.

**Dependencies:** none. Merge it before any other task that edits `App.tsx`.

### T-02: One unreadable store must not stop the others

**Size:** M
**Batch:** 1

**Files modified:** `apps/web/server/heads-feed.ts`, `events.ts`, `portal.ts`, `apps/web/src/live/shared-feed.ts`, the feed part of `apps/web/client/App.tsx` (a few lines, see below), and `docs/procedures/web-run.md` lines 214 and 565.

**Interfaces:**

```text
FeedEvent "stale" data: { since, message, retryInMs, stores?: string[] }
  stores absent: no head could be read. stores present: only these are stale.
FeedStatus: { asOf?, stale?, failed: { repository, since, message }[] }
#readHeads(stores): { heads: Map<path, head>, failures: Map<path, message> }
FeedSnapshot (GET /api/state) gains failed, the same list
```

**Change:**

- `#readHeads` returns every head it read and every failure. It no longer turns one failure into a failed poll.
- When at least one store answered, `#pollOnce` handles the stores that answered exactly as today. A failed store keeps its last head in `#heads`, is not treated as gone, and is listed in `failed` with the time it first failed.
- `cacheKey(stores)` returns nothing only when one of the stores it was given has failed. Other stores keep their kept reads.
- Each failed store has its own retry time: 1, 2, 4 seconds and so on up to `max_backoff_seconds`. Healthy stores keep the normal interval, so a store that times out does not slow every poll.
- Emit a partial `stale` event when the set of failed stores changes. When a store recovers, emit `change` naming it, and a partial `stale` for any that remain.
- When no store answered, keep today's behaviour exactly, including the doubling wait and the event without `stores`.
- `healthy()` stays false when the whole feed is stale or no store is open. It becomes true when only some stores failed, because a restart cannot repair one store's database.
- The client keeps full and partial staleness apart. The notice reads "Live updates stopped for alpha since 14:02; other stores are live". `GET /api/state` stays 200 for a partial failure, so the polling fallback carries `failed` too.

**Acceptance criteria:**

- [ ] With two stores open and one head failing, when the other store changes, the feed shall emit `change` naming the healthy store within one poll interval.
- [ ] With one head failing, two board reads of the healthy store shall run `bd list` for it once.
- [ ] With one head failing, `GET /healthz` shall answer 200. With every head failing, it shall answer 503.
- [ ] If a store's head fails, then the feed shall not list that store as unchanged or as gone, and a board read of it shall go to `bd`.
- [ ] When the failed store recovers, the feed shall emit `change` naming it, and the notice shall clear.
- [ ] The existing test "should keep the last state with a stale stamp, retry with a doubling wait..." shall pass unchanged.

**Tests:** `apps/web/test/heads-feed.test.ts`, using its two-store host with a `bd` that fails for one directory (`scriptedBd` in `stores.spec.ts` shows how), and one case in `apps/web/e2e/stores.spec.ts` for the notice.

**Dependencies:** none. Its `App.tsx` edit is the notice text and the subscription. If T-01 merges first, that code is in `board-data.ts`.

### T-03: Page the Backlog and the sprint list

**Size:** S
**Batch:** 1

**Files modified:** `packages/web-ui/src/Backlog.tsx`, `packages/web-ui/src/web-ui.css`, `packages/web-ui/test/`.

**Change:**

- Export `BACKLOG_PAGE = 100`, matching `QUEUE_PAGE`. `Backlog` draws the first 100 rows, then a "Show 100 more of N" button with class `bu-column-more`. This covers the sprint list, which uses the same component.
- Use 25 rows at 640 px or less. Move `columnPage()` from `Board.tsx` into a shared `usePageSize(wide, narrow)` hook and use it in both.
- Keep a row with a write in flight drawn even when its new position is past the limit.
- Add `bu-stack` to the table and a `data-label` to each cell. Rows then stack on a narrow screen, as the existing rule at `web-ui.css:672` supports. Today the table scrolls sideways.
- Change the actions column heading from "Order" to "Actions", because it also moves tasks between sprints.

**Acceptance criteria:**

- [ ] When 230 open issues load, the Backlog shall draw 100 rows, then 200, then 230, and then no button.
- [ ] The count line shall always state the full number of open issues, not the number drawn.
- [ ] When a row past the limit is saving a priority change, it shall stay drawn until the write settles.
- [ ] When a row is moved with Up or Down, its new place shall be computed from the full list, not from the drawn rows.
- [ ] At 390 px, each row shall show every field with its label and the page shall not scroll sideways.
- [ ] If the list is empty, then the view shall say "No open tasks" instead of drawing an empty table.

**Dependencies:** none.

### T-04: Command palette on a large store

**Size:** S
**Batch:** 1

**Files modified:** `packages/web-ui/src/CommandPalette.tsx`, `packages/web-ui/test/palette.test.tsx`. After T-01, also the command list in `App.tsx`.

**Change:**

- Draw at most 50 matches. Below them, say "N more: keep typing to narrow".
- Order matches so that an exact id comes first, then labels that start with the query, then the rest in their current order.
- Split the query into words once per keystroke, not once per command.
- When the arrow keys move the active option, call `scrollIntoView({ block: "nearest" })` on it. Do not scroll on mouse movement.
- New optional prop `fallback?: (query: string) => PaletteCommand | undefined`, offered last. `App` returns "Open task <query>" when the query is one word that looks like a Beads id and no loaded issue has that id. It opens the issue route with the current store, or with none, in which case the server already searches every open store and offers a choice.

**Acceptance criteria:**

- [ ] When 8,000 issues match, the palette shall draw 50 options and state how many more match.
- [ ] When the user presses the down arrow past the visible options, the active option shall be inside the list's visible area. This needs a browser test, since jsdom has no layout.
- [ ] When the user types the full id of a closed task that is not loaded and presses Enter, the app shall open that task.
- [ ] If that id is in no open store, then the task page shall show the server's not-found message.
- [ ] When a query matches a loaded id exactly, Enter shall open that task, whatever else matches.

**Dependencies:** the `fallback` wiring needs T-01. The component change does not.

### T-05: TanStack Query for every read

**Size:** L
**Batch:** 2

This is step 3 of the D-10 correction. It replaces three hand-written read hooks with one library.

**Files created:** `apps/web/client/queries.ts`.

**Files modified:** `apps/web/package.json` (add `@tanstack/react-query`, pinned to the exact current 5.x release), `main.tsx`, `board-data.ts`, every page from T-01, `review.tsx`. **Removed:** `view-read.ts`, once nothing imports it.

**Interfaces:**

```text
keys.board(store?)            ["board", store ?? "*"]
keys.issue(store?, id)        ["issue", store ?? "*", id]
keys.roadmap(store)           ["roadmap", store]
keys.analytics(store, w, s)   ["analytics", store, weeks, sprint ?? ""]
keys.sessions(store)          ["sessions", store]
keys.queue(blocked)           ["queue", blocked]
keys.review, keys.projects, keys.outcomes, keys.hosted, keys.held(path)

invalidateFor(client, stores: string[])
  []        invalidate everything
  [a, b]    invalidate keys whose store is a, b or "*", and the views that span stores
```

**Change:**

- Client defaults: `staleTime: Infinity`, `refetchOnWindowFocus: false`, `retry: false`. The change feed and `REFRESH_EVENT` decide when to read again. The server owns retries towards `bd`.
- One component subscribes to the feed and calls `invalidateFor` with `message.data.stores`. One listener maps `REFRESH_EVENT` to invalidating everything. Remove the subscriptions inside the hooks.
- Keep the outcomes read's 60-second interval through `refetchInterval`.
- `reduceBoard` stays, for optimistic moves and reorders. Mount the board's state with `key={store ?? "*"}` so that a new store starts from `INITIAL_BOARD_STATE`, and feed it each new query result as `load-succeeded`.
- Before a write, call `cancelQueries` on that board key, and pass the query's `signal` to `fetch` in `call()`. After the write settles, invalidate that store's keys. A read that began before the write then cannot land after it.
- Never use one store's data as a placeholder for another. Within one store, Analytics may keep its old chart while a new week range loads, marked `aria-busy`.
- The issue page and the held page read through the same client, so they refresh on live updates.
- A handled failure still arrives as `ApiFailure`. An unexpected error goes to the page's error text and does not become an unhandled rejection, as `App.tsx:287` allows today.

**Existing behaviours to preserve** (one test each, most exist): a failed read keeps the same store's last data and names the failure; a late older answer never replaces a newer one; several stores report failures separately; an open owner menu, open card details and scroll position survive a refresh.

**Acceptance criteria:**

- [ ] When the user switches from store A to store B, no card of A shall be drawn after the switch, whether B's read is pending, succeeds or fails.
- [ ] Roadmap, Analytics and Sessions shall meet the same rule.
- [ ] Given a board read that started before a move and finishes after it, the card shall stay in its new column.
- [ ] When a `change` event names only store B while store A is shown, the page shall send no board request.
- [ ] When a `change` event names the open task's store, the task page shall show the new values without a reload.
- [ ] When two parts of the page need the same read at once, the page shall send one request.
- [ ] If the server cannot be reached, then the page shall keep that store's last data and say what failed.

**Tests:** `apps/web/test/` with jsdom and a stubbed `fetch` for the ordering cases; `apps/web/e2e/stores.spec.ts` and `detail.spec.ts` for store switching and the live task page. Move the `useViewRead` test in `outcome-refresh.test.ts` to the new query and keep both of its assertions.

**Dependencies:** T-01. Merge after T-02 so the feed event has its final shape.

### T-06: Read the board only where it is shown

**Size:** M
**Batch:** 3

**Files modified:** `apps/web/server/routes.ts`, `apps/web/client/api.ts`, `queries.ts`, `App.tsx`, `docs/procedures/web-run.md` (route table).

**Interface:**

```text
GET /api/shell   (browser session; runs no bd command)
  { asOf, repositories, rank, closeReasonClasses, softWipLimit, problems, health, closed? }
```

`shellRoute` uses `context.stores.read()`, `context.config()` and `context.health.lines()`. When no store is open, it answers 200 with an empty `repositories` and the reason in `closed`.

**Change:**

- The store picker, the palette's store commands, the close dialog and the banners use `/api/shell`. They no longer wait for a board read.
- Run the board query only on Board, Backlog and Sprints, and while the palette is open. While the palette waits, its scope line says "loading tasks".
- On an issue, the current store is `route.store`, or the store the server resolved. The board query for the palette uses that store.
- Leave the fields of `GET /api/board` alone. The MCP board route shares its handler.

**Acceptance criteria:**

- [ ] When the page opens on Review, Queue, Projects, Sessions or an issue, it shall send no `/api/board` request until the palette opens.
- [ ] When the board read takes 10 seconds, the store picker shall list the stores within one second. Use a stubbed delay and the suite's `budget()` scale.
- [ ] `GET /api/shell` shall run no `bd` command. Assert it from the scripted `bd` call log.
- [ ] `GET /api/shell` shall never name a repository that is not on the allowlist. Add it to the cases in `tenant-guard.test.ts`.
- [ ] If the shell read fails, then the page shall name the failure and the open view shall still load.

**Dependencies:** T-05.

### T-07: Forget only the store that was written

**Size:** M
**Batch:** 2

**Files modified:** `apps/web/server/routes.ts`, `app.ts`, `heads-feed.ts`, `queue-view.ts`, and the POST rows of `dispatch.ts`, `receiver-api.ts` and `mcp.ts`.

**Interface:**

```text
Route.forgets?: "store" | "all" | "none"      default for a POST: "all"
HeadsFeed.forget(repository?: string)         no argument: every store
```

**Change:**

- `app.ts` calls `forget` around a POST according to `route.forgets`. `"store"` uses the `store` query parameter, and falls back to every store when the request names none.
- Set `"store"` on the issue writes: status, close, priority, rank, sprint, owner and list-rank, and on their MCP twins.
- Set `"none"` only on the receiver routes for receipts, shown, progress and goal, after confirming that the handler writes no Beads store. Leave everything else at the default.
- Replace the single `#revision` with one per store plus a global one. Both go into `cacheKey`, so a read that began before a write is still discarded.
- `queue-view.ts` reads each store through `context.feed?.read(store, true) ?? readStoreBoard(store)`, as `projects.ts:104` does.
- Send every `GET` JSON reply through `sendReadJson`, except receiver routes. That adds gzip and an ETag to the Queue, Projects, Roadmap, Analytics and Sessions replies. Confirm the member handler's cache header still lets a browser revalidate.
- The Queue page asks for all rows once and applies "Blocked only" on the page, since each row already carries `blocked`. Keep the server's `?blocked=1` for other callers.

**Acceptance criteria:**

- [ ] When a card in store A moves, the next board read shall run `bd list` for A and not for B.
- [ ] When a receiver posts a receipt, the next board read shall run no `bd list`.
- [ ] Given a read of A that began before a write to A, the feed shall not keep its result.
- [ ] While no head has moved, opening the Queue view after the Board shall run no `bd list`.
- [ ] When a client sends the ETag of an unchanged Queue reply, the server shall answer 304.
- [ ] If a POST names no store, then every store's kept read shall be dropped.
- [ ] Toggling "Blocked only" shall send no request and shall keep the current order.

**Tests:** `heads-feed.test.ts`, `read-delivery.test.ts`, and the Queue cases in `w1-views.test.ts`.

**Dependencies:** T-02, because both rewrite the cache in `heads-feed.ts`.

### T-08: Search and filters on Board, Backlog and Sprints

**Size:** M
**Batch:** 3

**Files created:** `packages/web-ui/src/filter/issueFilter.ts`, `packages/web-ui/src/filter/FilterBar.tsx`, with tests.

**Files modified:** `route.ts`, `BoardPage.tsx`, `BacklogPage.tsx`, `SprintsPage.tsx`, `Board.tsx`, `web-ui.css`, `packages/web-ui/src/index.ts`.

**Interfaces:**

```text
IssueFilters { q?: string; priority?: Priority[]; type?: string[]; label?: string[]; owner?: string[]; unassigned?: true }
decodeIssueFilters(query): IssueFilters        unknown or malformed values are dropped
withIssueFilters(query, filters): string       other parameters are kept as written
filterIssues(issues, filters): Issue[]         any value within a key, every key together
filterChoices(issues): { types, labels, owners }
```

`q` splits on spaces. Every word must appear, in any case, in the id, display id or title.

**Change:**

- `FilterBar` is one row above the view: a search field, then Priority, Type, Label and Owner, then "Clear" when anything is set. Owner includes "Unassigned". Follow the Queue view: a native select with one value per key. The URL accepts several values, and the bar shows "2 chosen" when a link carries more than one.
- At 640 px or less, show the search field and a "Filters" button with the number set. The button opens the rest below it.
- The URL holds the filters. Typing replaces the history entry, and choosing from a select adds one. `navigate` gains `{ replace?: boolean }`.
- Sidebar links between Board, Backlog and Sprints keep the filters, and so does changing store.
- Filter the issues before `boardView`, `backlogView` and `sprintView`. Pass the typed value through `useDeferredValue`.
- While a filter is set, a column header says "3 of 41", through a new optional Board prop `totals?: Readonly<Record<string, number>>`.
- Reset the "Show more" count when the filters change.
- `/` focuses the search field, through the existing keymap and its off switch. The current defaults do not use `/`.

**Acceptance criteria:**

- [ ] When a user opens `/?q=login&priority=1`, the Board shall show only P1 tasks with "login" in the id or title.
- [ ] When the user then chooses Backlog, the same filter shall apply and stay in the URL.
- [ ] When the user types "login", the browser's Back button shall leave the view and not step through letters.
- [ ] When no task matches, the view shall say "No task matches these filters" with a Clear button.
- [ ] When a card is dragged within a filtered column, its new rank shall fall between the drawn neighbours, as it does on the sprint board.
- [ ] If the URL carries `priority=9`, then the view shall ignore it and show every priority.
- [ ] When a live update brings in a task that does not match, the Board shall not draw it.
- [ ] Every control shall be reachable by keyboard and named for a screen reader, and shall be at least 44 px tall on touch.

**Dependencies:** T-01, T-03 and T-05.

### T-09: A task page you can work from

**Size:** M
**Batch:** 3

**Files modified:** `packages/web-ui/src/IssueDetail.tsx`, `detail/IssueLinks.tsx`, `IssuePage.tsx`, `route.ts`, `App.tsx`, `apps/web/server/routes.ts`, `api.ts`.

**Change:**

- Keep the reader's place. The store in the sidebar is the task's store, so "Board" returns to that store. A back link above the title names the view it returns to ("Back to Backlog") and restores its filters and scroll position. Opened directly, the page links to that store's Board.
- While loading, show the id and "Reading the task...". If the list already holds the task, show its title, status, priority and owner at once from the list, and fill in the rest.
- Status becomes a select. It uses the guarded move, and choosing closed opens the existing close dialog. Priority uses the existing `PriorityEdit`. Both show a conflict as the list does.
- Parent, dependency and blocker links open inside the app. Today they reload the whole page, because `IssueDetail` and `IssueLinks` render plain links with no click handler.
- Add a comment box. The route is `POST /api/issues/:id/comments` with `{ text }`, using the `bd` client's existing `comment` call. The author is `bd`'s own configured actor. Do not take an author from the request.
- Read comments separately from the issue, so a slow comment read does not hold back the task. Add `GET /api/issues/:id/comments`, and keep `comments` in the current reply until the MCP client has moved.
- Editing the title, description and labels is not in this task. See [Open Questions](#open-questions).

**Acceptance criteria:**

- [ ] When a task is opened from `/backlog?store=beta&q=login` and the user follows the back link, the Backlog shall show the same store, filter and scroll position.
- [ ] When the status is changed on the task page and the stored status had moved, the page shall show the stored value and a conflict notice naming the field.
- [ ] When closed is chosen, the page shall ask for a reason and write nothing if the dialog is cancelled.
- [ ] When a comment is sent, it shall appear once, after the server confirms it. If the write fails, then the typed text shall stay in the box beside the error.
- [ ] If a comment is empty or longer than 10,000 characters, then the server shall answer 400 and run no `bd` command.
- [ ] While comments are still loading, the title, fields and description shall be visible.
- [ ] When the user follows a parent link, the app shall open it without reloading the page.

**Dependencies:** T-05 and T-06.

### T-10: Create a task

**Size:** M
**Batch:** 3

**Files created:** `packages/web-ui/src/NewTaskDialog.tsx`, with tests.

**Files modified:** `apps/web/server/routes.ts`, `api.ts`, `App.tsx`, `BoardPage.tsx`.

**Change:**

- Serve the existing `createRoute` at `POST /api/issues` for a browser session as well. Accept `labels: string[]`, each checked by the quick-add rule that a label holds no comma.
- Make the new task's display id match the store. `createRoute` returns only the hash id today. Where `storeUsesDisplayIds` in core says the store uses display ids, follow core's `planDisplayId`, as the mod does. If the second write fails, return the created id with a notice and do not report the creation as failed.
- A "New task" button sits in the app bar and in the palette. The dialog has a title, a store (required when several are open, preset to the current one), type, priority (P2) and labels. In the Sprints view it also presets the selected sprint's label.
- The title field accepts the quick-add shorthand through core's `parseQuickAdd`, and the dialog shows what it understood. `@name` is refused with a note, because an owner change goes through the owner picker's rules.
- On success, close the dialog and show a notice with a link to the task. The view refreshes through T-05.

**Acceptance criteria:**

- [ ] When the user submits a title, the server shall create one task in the chosen store and the page shall link to it.
- [ ] When the submit button is pressed twice quickly, one task shall be created.
- [ ] If the create fails, then the dialog shall stay open with every value kept and the failure named.
- [ ] If several stores are open and none is chosen, then the dialog shall not submit and shall say why.
- [ ] If a request names a store that is not on the allowlist, then the server shall refuse it and run no `bd` command.
- [ ] In a store that uses display ids, the new task shall have one that no loaded task has.

**Dependencies:** T-05 and T-06.

### T-11: Reorder controls that do what they say

**Size:** S
**Batch:** 2

This applies [D-1](#d-1). The rank that is written does not change.

**Files modified:** `packages/web-ui/src/MoveToMenu.tsx`, `Board.tsx`, `Backlog.tsx`, `sprint/order.ts`, `BoardPage.tsx`, `BacklogPage.tsx`, `SprintsPage.tsx`.

**Interfaces:**

```text
rankSlots(issues in drawn order): Map<id, { ranked: boolean; index: number; rankedCount: number }>
  one entry per card, within its column on a board or its priority on a list

MoveToMenu order items
  "Move to top"               always, unless already first and ranked
  "Up one place"              ranked cards; disabled on the first
  "Down one place"            ranked cards; disabled on the last ranked card
  "Place after ordered cards" unranked cards, when rankedCount > 0
```

**Change:**

- An unranked card no longer offers "Up one place" or "Down one place", since neither can happen.
- While dragging over the unranked part of a column, draw the drop line after the last ranked card, which is where the card will land.
- Backlog's Up and Down buttons follow the same rule. For an unranked row, a single "Top" button replaces them.
- Rename nothing else. `planRank`, `planListRank` and the server routes stay as they are.

**Acceptance criteria:**

- [ ] Given six unranked cards, the fourth card's menu shall offer "Move to top" and no one-place item, and choosing it shall make that card first.
- [ ] Given three ranked and three unranked cards, "Place after ordered cards" on the last card shall make it fourth.
- [ ] When a card is dragged over an unranked card, the line shall appear at the slot the card takes after the drop.
- [ ] The first ranked card's "Up one place" and the last ranked card's "Down one place" shall be disabled.
- [ ] If the card's status changed elsewhere, then the reorder shall roll back with the existing conflict notice.

**Dependencies:** T-01 and T-03.

### T-12: Labels and states that tell the truth

**Size:** S
**Batch:** 2

**Files modified:** `packages/web-ui/src/Board.tsx`, `CloseIssueDialog.tsx`, `RoadmapPage.tsx`, `AnalyticsPage.tsx`, `SessionsPage.tsx`, `BoardPage.tsx`, `App.tsx`.

**Change:**

- Closed column: when any store returned `CLOSED_PAGE_SIZE` closed tasks, the header says "latest 25", or "latest 25 per store" when several are open, in place of a bare count. Pass it as `countLabel?: Readonly<Record<string, string>>`.
- Unlisted statuses: when `view.unplaced` has cards, draw a last column headed "Status not in this store". Its cards show their status and can be moved out. Nothing can be dropped into it.
- Views that need one store: while several are open and none is chosen, show one panel, "Choose a store to see its roadmap", with a button for each store. Show no loading text and no other store's data, and send no request. Until the store list is known, show only the loading text.
- Close dialog: while the button is disabled, say that a few words are needed after the class, for example `done: fixed in the last release`.
- Column heading ids: build them from the column's position. Today a status with a space in it breaks `aria-labelledby` (`Board.tsx:274`).
- Page title: set `document.title` to the view and store, or to the task's id and title. It is always "beads-ui" now, so several tabs look the same.

**Acceptance criteria:**

- [ ] With 25 closed tasks returned for one store, the closed column shall say "latest 25". With 24, it shall say "24".
- [ ] A task whose status `bd statuses` does not list shall be visible on the Board.
- [ ] With two stores open and none chosen, Roadmap shall show a button per store, no element with `aria-busy="true"`, and shall send no `/api/roadmap` request.
- [ ] When a store button is pressed, that store's roadmap shall load and the URL shall name the store.
- [ ] A column whose status is "needs review" shall have that text as its accessible name.
- [ ] When a task is open, the browser tab shall show its id and title.

**Dependencies:** T-01. Do the one-store panel after T-05.

### T-13: The live browser pass

**Size:** M
**Batch:** 1 for the baseline, 4 for the comparison

Run the [live checks](#checks-that-need-a-live-browser) on the base commit first, so later claims have something to compare with. Run them again after batch 3.

**Files created:** `docs/designs/evidence/web-task-views/`, with the figures and screenshots.

**Acceptance criteria:**

- [ ] The baseline and the final run shall use the same generated store, browser, window size and host, and shall record the host's load.
- [ ] Each check shall record a number or a screenshot, before and after.
- [ ] A check that shows no problem on the base commit shall be recorded as such, and the ranking above corrected.
- [ ] Any new fault found shall be filed with its steps.

**Dependencies:** none for the baseline.

## Batch Plan

Tasks in one batch can run at the same time, except where a row says otherwise.

| Batch | Tasks | Main files | Exit gate |
|---|---|---|---|
| 1 | T-01, T-02, T-03, T-04 (component part), T-13 (baseline) | T-01: `App.tsx`. T-02: `heads-feed.ts`. T-03: `Backlog.tsx`. T-04: `CommandPalette.tsx` | Every criterion checked, `npm run lint` and `npm test` green, browser suite green |
| 2 | T-05, T-07, T-11, T-12, T-04 (wiring) | T-05: `queries.ts`, pages. T-07: server. T-11 and T-12 share `Board.tsx` and `BoardPage.tsx`, so one person takes both, in that order | The same, plus the store-switch and late-read cases failing on the batch 1 build and passing on this one |
| 3 | T-06, then T-08, T-09 and T-10 together | T-06: `routes.ts`, `App.tsx`. T-08: `filter/`. T-09: `IssueDetail.tsx`. T-10: `NewTaskDialog.tsx` | The same, plus reviewed screenshots of every new state |
| 4 | T-13 (comparison) | Evidence only | Before and after figures committed |

If only one person is available, take T-02, T-01, T-03, T-05, T-08, T-09, T-07, T-06, T-10, T-11, T-12 and T-04 in that order.

## Checks that need a live browser

Use a generated store of about 8,000 tasks, 6,600 of them open, and a second small store. Check at 1280 px, and at 390 px with touch.

| # | Check | How | Treat as a fault when |
|---|---|---|---|
| L-1 | Freeze on a live update | Performance recording while a task changes in `bd`, once with Review open and once with Board open | One main-thread task is longer than 200 ms |
| L-2 | Selecting a card | React profiler while clicking a card. The build runs the React Compiler, so the code alone does not say how much redraws. `Board` passes one `props` object to every card, which suggests that all of them do | Cards other than the old and new selection render |
| L-3 | Opening the Backlog | Time from the click to the last row, and the element count | Over 1,000 ms cold or 100 ms warm, the limits in `e2e/qa/budgets.json` |
| L-4 | Typing in the palette | Input delay on the first letter | Over 100 ms |
| L-5 | Switching to a slow store | Delay one store's `bd` by 5 seconds, then switch | Any card of the previous store is visible |
| L-6 | One broken store | Make one store's `bd` exit 1, change a task in the other, and watch `/healthz` | The change does not appear, or health is not 200 |
| L-7 | Phone Board length | Page height at 390 px, with nine statuses and full columns | Reaching the last column takes more than about eight screens. If so, add a column jump list above the Board |
| L-8 | Stale notice on narrow bars | Below the `@5xl` width the text is hidden and only an icon with a `title` shows (`shell.tsx:433`) | A touch user has no way to read the text. If so, make it a button that opens the text |
| L-9 | Dragging by touch | Drag a card at 390 px | The page scrolls, or the drag cannot start |

L-2 decides one extra change. If every card redraws, pass `Card` its own values and stable callbacks in place of the whole `props` object, inside T-11.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| T-01 moves a lot of code and conflicts with anything else in `App.tsx` | It merges first and alone. It moves code without rewriting it, and the browser suite passes with no assertion changed |
| T-02 hides a real outage behind a healthy answer | Health still fails when no store can be read. A partial failure is named in the page and in `GET /api/state` |
| T-05 loses an ordering or retention rule that the hand-written hooks had | The behaviours to preserve are listed, each with a test, and the old test's assertions are kept |
| T-07 leaves a stale read after a write that nobody classified | A POST clears everything unless its route says otherwise. The 60-second age limit on kept reads stays |
| Filters hide a task, and the user thinks it is gone | The header says "3 of 41", and the empty state offers Clear |
| The measured times came from a loaded host | No acceptance criterion uses them. T-13 measures again in a browser |

<!-- /doc:region name="task_breakdown" -->

<!-- doc:region name="decisions" kind="replaceable" -->

## Decisions

### Decision Summary

| # | Decision | Options Considered | Recommended (AI) | Chosen | Diverged? | Rationale | Status |
|---|----------|-------------------|------------------|--------|-----------|-----------|--------|
| D-1 | What a reorder does among cards that have no rank | (a) offer only moves that can happen, (b) rank every card above the slot, (c) leave it | (a) | (a) | No | Fixes the misleading control and keeps the one-key rule | `✅ Resolved by Opus architect` |
| D-2 | Where the Board filters live | (a) a URL-backed matcher in `packages/web-ui`, (b) core's text filter, (c) a server query | (a) | (a) | No | The page already holds the data, and the Queue view sets the pattern | `✅ Resolved by Opus architect` |
| D-3 | How long lists are drawn | (a) "Show more" pages, (b) virtual scrolling | (a) | (a) | No | Matches Board and Queue, and keeps find-in-page and drag simple | `✅ Resolved by Opus architect` |

### Decision Details

<a id="d-1"></a>

#### D-1: What a reorder does among cards that have no rank — `✅ Resolved by Opus architect`

**Context.** D-6 of the beads-ui design has a reorder write one key and never touch another card. D-21 of the web app design turned reordering on by default. Until someone orders a column, none of its cards has a key, so a single key can only place a card among the ranked ones, at the top.

##### (a) Offer only the moves that can happen, and draw the drop line where the card will land

**Pros:**

- The control and the result agree.
- One write per reorder, as D-6 requires.
- Needs no server change.

**Cons:**

- A person cannot place a card in the middle of an unranked column in one step.

##### (b) Rank every card above the slot in the same action

**Pros:**

- A card lands exactly where it is dropped.

**Cons:**

- Dropping at slot 40 writes 40 tasks, one `bd` call after another.
- Changes tasks the user did not touch, each a new revision that other sessions may be guarding against.
- Reverses D-6.

##### (c) Leave it

**Pros:**

- No work.

**Cons:**

- "Down one place" moves a card up.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) Offer only the moves that can happen, and draw the drop line where the card will land.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=low; ai-profile=architect -->
<!-- decision-lineage: decision-id=web-task-views/D-1; decision-topic=reorder among unranked cards; governs=apps:web,views:rank; normalized-proposition=the web app offers only reorders a single rank key can express; applicability=phase:web-task-views; outcome-id=; relation=refines; related-decision-id=beads-ui-web-app-design/D-21; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

It keeps both earlier decisions and removes the misleading result. The con is reduced by "Move to top" and "Place after ordered cards": a person can order the cards that matter in a few moves, and every ranked card can then be placed exactly.

---

<a id="d-2"></a>

#### D-2: Where the Board filters live — `✅ Resolved by Opus architect`

**Context.** Core has a text filter with `type:`, `label:`, `assignee:`, `sprint:` and `ready:` terms. It has no priority term and no free text. The Queue view uses separate URL parameters and select controls.

##### (a) A URL-backed matcher in `packages/web-ui`

**Pros:**

- A filtered Board can be linked and reloaded.
- Works like the Queue view.
- Needs no plugin release.

**Cons:**

- A second matcher exists beside core's.

##### (b) Extend core's text filter

**Pros:**

- One matcher for the mod and the web app.

**Cons:**

- People must learn a query syntax to narrow a board.
- Changes the mod's filter language and needs a plugin release while other mod work is in flight.

##### (c) Filter on the server

**Pros:**

- Smaller replies.

**Cons:**

- Each letter typed is a request, and the change feed's kept reads do not help.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) A URL-backed matcher in `packages/web-ui`.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=low; ai-profile=architect -->
<!-- decision-lineage: decision-id=web-task-views/D-2; decision-topic=board and backlog filtering in the web app; governs=apps:web,packages:web-ui; normalized-proposition=Board, Backlog and Sprints filter loaded issues on the page from URL parameters; applicability=phase:web-task-views; outcome-id=; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

The data is already on the page and the pattern exists. To limit the con, the matcher is one pure file that uses the Queue view's `type` and `owner` names, so it can move into core later without changing a link.

---

<a id="d-3"></a>

#### D-3: How long lists are drawn — `✅ Resolved by Opus architect`

**Context.** Backlog and the sprint list draw every row. D-10 names TanStack Virtual among the chosen libraries. Board and Queue shipped "Show more" pages instead.

##### (a) "Show more" pages

**Pros:**

- The same control on all four lists.
- Drawn rows work with the browser's find, screen readers and the current drag code.

**Cons:**

- Someone who presses the button many times still builds a long page.

##### (b) Virtual scrolling

**Pros:**

- The page stays small however far a person scrolls.

**Cons:**

- Rows have varying heights and open menus, and a dragged row can be removed while it is held.
- The browser's find misses rows that are not drawn.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) "Show more" pages.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=low; ai-profile=architect -->
<!-- decision-lineage: decision-id=web-task-views/D-3; decision-topic=drawing long task lists; governs=apps:web,packages:web-ui; normalized-proposition=Backlog and sprint lists draw pages with a Show more button; applicability=phase:web-task-views; outcome-id=; relation=refines; related-decision-id=beads-ui-design/D-10; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

It matches what already shipped. Search and filters in T-08 reduce the need to page far, which answers the con. Check L-3 shows whether it is enough.

<!-- /doc:region name="decisions" -->

## Open Questions

1. Should the task page also edit the title, description and labels? These writes have only a status guard today, so two people editing one description could overwrite each other. A revision guard for `bd update` should be confirmed first.
2. How does the service manager act on `health_failures_before_restart = 3`? The setting is declared in `webapp.toml`, but the restart itself happens in another package and was not observed. It affects how urgent T-02 is, not what T-02 builds.
3. Does `bd list --brief` include blocking dependencies on every supported version? The Queue view's "Blocked by" text depends on it. If it does not, the Board could not show blocked tasks from the same read either.

<!-- doc:region name="approval_log" kind="append_only" -->

## Approval Log

| Date | Decision | Actor | Notes |
|------|----------|-------|-------|

<!-- /doc:region name="approval_log" -->
