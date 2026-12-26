---
title: "Shared parts for a family of small web apps"
category: design
tags: [design, web-app, shadcn, base-ui, tailnet-app-kit, launcher, live-updates, sign-in]
status: draft
source: "claude-opus-5-6"
template_version: "design-1.0.0"
delegation_provenance:
  version: 2
  contributors: []
stub: false
---

<!-- doc:region name="overview" kind="replaceable" -->

# Shared parts for a family of small web apps — Design Document

## Founding Ask Coverage

`founding_ask_ref`: UNVERIFIED. The original request is kept outside this public repository. This index covers the design brief and is non-authoritative.

| Brief requirement | Coverage |
|---|---|
| Say what a task board, an operations page, a monitoring page, a job page, an assistant app and a portal should share | [What each app shares](#what-each-app-shares) |
| UI parts | [Shared UI](#shared-ui), [D-1](#d-1), [D-2](#d-2) |
| Sign-in | [Sign-in](#sign-in), [D-3](#d-3) |
| A launcher | [Launcher](#launcher), [D-5](#d-5) |
| Updates pushed on events instead of polling | [Live updates](#live-updates), [D-4](#d-4) |
| Adopt an open source component system, with live-checked candidates, licence and upkeep | [Options and prior art](#options-and-prior-art) |
| File-level first steps and acceptance checks | [Implementation Phases](#implementation-phases) |
| Say what could not be seen in the other apps | [What must be checked in the other apps](#what-must-be-checked-in-the-other-apps) |

**Status:** DRAFT

**Created:** 2026-12-24

**Research:** [UI libraries and the responsive shell](../research/beads-ui-ui-libraries-and-responsive-shell.md)

## Table of Contents

- [Founding Ask Coverage](#founding-ask-coverage)
- [Table of Contents](#table-of-contents)
- [Executive Summary](#executive-summary)
- [Summary for a wide audience](#summary-for-a-wide-audience)
- [Problem Statement](#problem-statement)
- [Evidence and its limits](#evidence-and-its-limits)
- [Options and prior art](#options-and-prior-art)
  - [Component systems](#component-systems)
  - [Launchers and portals](#launchers-and-portals)
  - [Sign-in products](#sign-in-products)
  - [Event delivery](#event-delivery)
- [Design Overview](#design-overview)
  - [What each app shares](#what-each-app-shares)
- [Shared UI](#shared-ui)
- [Launcher](#launcher)
- [Sign-in](#sign-in)
- [Live updates](#live-updates)
- [Data Model](#data-model)
- [Integration](#integration)
  - [Modular sub-system fit](#modular-sub-system-fit)
  - [What must be checked in the other apps](#what-must-be-checked-in-the-other-apps)
- [Implementation Phases](#implementation-phases)
  - [Phase 1: Shared modules and registry in the kit](#phase-1-shared-modules-and-registry-in-the-kit)
  - [Phase 2: Signals in the kit](#phase-2-signals-in-the-kit)
  - [Phase 3: Move the board onto the shared parts](#phase-3-move-the-board-onto-the-shared-parts)
  - [Phase 4: Move the other apps](#phase-4-move-the-other-apps)
- [Implementation Audit](#implementation-audit)
- [Risks and Mitigations](#risks-and-mitigations)
- [Design Decisions](#design-decisions)
  - [Decision Summary](#decision-summary)
  - [Decision Details](#decision-details)
  - [D-1: Component system](#d-1)
  - [D-2: How shared code reaches each app](#d-2)
  - [D-3: Sign-in](#d-3)
  - [D-4: What triggers an update](#d-4)
  - [D-5: Launcher and portal](#d-5)
  - [D-6: One origin or one per app](#d-6)
  - [D-7: How whole page sections reach each app](#d-7)
- [Open Questions](#open-questions)
- [Approval Log](#approval-log)
- [Sources](#sources)

## Executive Summary

Adopt shadcn/ui on Base UI with Tailwind CSS v4 for every app. The task board already runs on it, both libraries are MIT licensed, and both had a release this month.

Put the shared parts in `tailnet-app-kit`, the public BSD-3-Clause package the board already installs. It already supplies security headers, health checks, app registration and a live-data client. It gains four things: a launcher module, a theme module, a shadcn registry for the visible parts, and a signal that tells an app its data changed.

Keep the current access model, where the private network admits the user and no app has a login page. Give every app the same identity function and the same owner check on writes.

Keep server-sent events to the browser. Today every feed we could read is driven by a timer on the server. Add a trigger so a change is sent when it happens, and keep a slow timer to catch missed signals.

## Summary for a wide audience

Six small web apps should look alike, open from the same menu and show new data without a refresh. This design puts the common pieces in one shared package, so a fix is made once and each app picks it up. People already on the private network keep going straight in, with no password page.

## Problem Statement

Each app needs the same frame: a top bar, an app menu, a theme, an access rule and live data. The board has built its own copy of most of these, and the shared kit has a second copy of some. Without a shared source, each new app adds another version to maintain.

## Evidence and its limits

This design is based on the source of the board at commit `396db83`, the source of `tailnet-app-kit` at commit `e8bf20d`, and public pages read on 2026-12-24. The other five apps were not visible. Statements about them are either taken from documents in this repository, and dated, or listed as [checks to make](#what-must-be-checked-in-the-other-apps).

What the board and kit do today:

| Area | Current state | Evidence |
|---|---|---|
| Components | shadcn/ui on Base UI, Tailwind v4, 8 copied components | `apps/web/components.json`, `apps/web/client/components/ui/` |
| Older styling | About 1,600 lines of CSS remain, and Tailwind's reset is off | `packages/web-ui/src/*.css`, `apps/web/client/*.css` |
| Theme | Board tokens feed shadcn's variables; the light or dark choice is in `localStorage` | `packages/web-ui/src/theme.css`, `apps/web/client/shell.css`, `apps/web/client/theme-preference.ts` |
| Launcher | A nine-dot menu that reads `/api/apps` from the portal | `apps/web/client/launcher.tsx` |
| Sign-in | None in the browser since 2026-11-30; host, origin and write checks remain | `apps/web/server/auth.ts`, [web access](../procedures/web-access.md) |
| Live data in the board | The server polls store heads every 10 s by default, then pushes one event | `apps/web/server/heads-feed.ts`, `apps/web/server/events.ts` |
| Live data in the kit | The server re-reads its source on an interval, then pushes the state | `tailnet_app_kit/live.py` |
| Browser client | Two separate clients: the board's shares one stream across tabs, the kit's does not | `apps/web/src/live/shared-feed.ts`, the kit's `js/client.js` |

Three defects turned up while reading, and the first steps fix them:

- The board's launcher replaces its app list with an empty one when `/api/apps` answers with an error status. A network failure keeps the old list. Both cases should keep it.
- The launcher button is drawn even when there are no apps, as happens when the board runs without a portal.
- The kit's documentation says apps carry no refresh button, and its app template still renders one.

## Options and prior art

### Component systems

Versions and downloads are from the npm registry, and stars and activity from the GitHub API, all read on 2026-12-24. Downloads cover 2026-12-17 to 2026-12-23.

| System | Licence | Latest release | Weekly downloads | GitHub stars | Fit here |
|---|---|---|---|---|---|
| shadcn/ui (CLI) | MIT | 4.24.1, 2026-12-04 | 19.2 M | 131,534 | In use on the board; code is copied into the app |
| Base UI | MIT | 1.10.0, 2026-12-18 | 36.6 M | 11,727 | shadcn's default base since July 2026; in use on the board |
| Radix primitives | MIT | dialog 1.3.6, 2026-12-17 | 106.8 M (dialog) | 19,870 | Still supported by shadcn; a different component API from Base UI |
| React Aria Components | Apache-2.0 | 1.23.0, 2026-12-02 | 8.8 M | 16,174 | Strong accessibility; would replace Base UI |
| Mantine | MIT | 9.9.2, 2026-12-24 | 4.6 M | 32,151 | Complete and active; its own styling and theme |
| Material UI | MIT core | 9.6.0, 2026-11-23 | 14.8 M | 99,569 | Mature; a second theme system |
| Chakra UI | MIT | 3.38.0, 2026-11-03 | 2.3 M | 40,838 | Its own styling and primitives |
| HeroUI | Apache-2.0 | 3.2.9, 2026-12-08 | 1.2 M | 31,486 | Tailwind on React Aria; a sideways move |
| Radix Themes | MIT | 3.3.0, 2026-01-31 | 1.7 M | 8,945 | Last push 2026-04-11 |
| Web Awesome | MIT, with a paid Pro tier | 3.16.0, 2026-12-09 | 0.18 M | 1,430 | Web components, so it also works without React |
| Shoelace | MIT | 2.20.1, 2025-03-11 | 0.19 M | 13,810 | Archived; its readme says it is sunset |
| Carbon | Apache-2.0 | 1.123.0, 2026-12-16 | 0.20 M | 9,717 | Dense admin look; brings its own design language |
| Cloudscape | Apache-2.0 | 3.0.1442, 2026-12-23 | 0.25 M | 2,713 | Built for operations consoles; its own look and layout |
| PatternFly | MIT | 6.7.0, 2026-10-15 | 0.25 M | 859 | Same position as Cloudscape |
| Fluent UI | MIT (npm) | 9.75.3, 2026-11-24 | 0.77 M | 20,485 | A second design language |

Paid kits were not priced. No requirement here needs a component that the free systems lack.

A component system built from nothing would add menus, focus handling and screen-reader behaviour to our own upkeep. It has no advantage over the systems above.

### Launchers and portals

| Option | Licence and activity | What it gives | Why it does or does not fit |
|---|---|---|---|
| Keep the portal registry and nine-dot menu | In use | One YAML list of apps, health in `/api/apps`, a menu in each app | Already works on the board; needs one shared source |
| Homepage | GPL-3.0; v2.11.0, 2026-12-22 | A dashboard page configured in YAML | A start page only; we found no menu to embed in another app |
| Dashy | MIT; 4.10.0, 2026-11-22 | A dashboard page | Same limit |
| Heimdall | MIT; v2.8.8, 2026-12-22 | A dashboard page | Same limit |
| Glance | AGPL-3.0; v0.8.8, 2026-11-07 | A feed-style start page | Same limit |
| Backstage | Apache-2.0; v1.58.0, 2026-12-15 | A developer portal with plugins | Apps would be rebuilt as plugins, which is far more than six apps need |

The features of the four start pages were judged from their documentation and descriptions. None was installed.

### Sign-in products

| Option | Licence and activity | What it gives | Why it does or does not fit |
|---|---|---|---|
| Tailscale Serve identity headers | BSD-3-Clause; v1.106.7, 2026-12-16 | The caller's login on each request, with incoming copies removed | In use; no extra service |
| oauth2-proxy | MIT; v7.15.6, 2026-11-05 | A login page in front of any app | Needs an identity provider and session cookies |
| Authelia | Apache-2.0; v4.39.28, 2026-09-17 | Single sign-on with a second factor | Another service to run |
| Pocket ID | BSD-2-Clause; v3.4.0, 2026-12-24 | Passkey sign-in as an OpenID provider | Another service; the best fit if a login page is ever needed |
| authentik | Not a standard licence per GitHub; 2026.11.1, 2026-12-17 | Full identity platform | Too large for this use |
| A login page in each app | Ours | Independent sessions | Six login systems to keep secure |

### Event delivery

| Option | Licence and activity | What it gives | Why it does or does not fit |
|---|---|---|---|
| Signal files watched by each app | Built into Node; `watchfiles` for Python is MIT, 1.3.0, 2026-09-21 | A local "something changed" notice with no service to run | Fits apps on the same host as their data |
| Server-sent events to the browser | Web standard | One-way push with automatic reconnect | In use on the board and in the kit |
| NATS | Apache-2.0; v2.15.4, 2026-12-15 | Messages between hosts | Worth adding when data and app are on different hosts |
| Centrifugo | Apache-2.0; v6.10.6, 2026-12-14 | A push server with channels | A service the apps do not need at this size |
| Mercure | AGPL-3.0; v1.1.10, 2026-12-23 | An event hub over server-sent events | Same, with a stricter licence |
| Database change streams | Depends on the store | Change data direct from the store | The [web app design](beads-ui-web-app-design.md#d-13) already judged this too much infrastructure for one app |

## Design Overview

**Status:** Proposed. Nothing in this document is built yet.

```mermaid
flowchart TD
    kit["tailnet-app-kit: modules, registry, signals, checks"]
    upstream["shadcn/ui and Base UI"]
    portal["Portal: app list at /api/apps"]
    board["Task board"]
    others["Operations, monitoring, jobs, assistant"]
    writers["Writers: hooks, jobs, webhooks"]
    upstream -->|components copied per app| board
    upstream -->|components copied per app| others
    kit -->|shared bar, launcher, theme, live client| board
    kit --> others
    kit --> portal
    portal -->|app list| board
    portal -->|app list| others
    writers -->|signal| board
    writers -->|signal| others
```

Each app stays a separate program with its own build and its own server. Nothing is shared at run time except the portal's app list, the browser origin and the signal directory.

### What each app shares

| App | Bar, launcher and theme | Identity and write guard | Live updates | Stays its own |
|---|---|---|---|---|
| Task board | Yes | Yes | Signal on a task write, slow sweep for synced changes | Board, review and composer views |
| Operations page | Yes | Yes | Signal from each webhook or cache refresh | Its tables and actions |
| Monitoring page | Yes | Yes | Push when an alert changes state; metrics stay sampled | Charts |
| Job page | Yes | Yes | Signal when a pipeline step ends | Its listings and filters |
| Assistant app | Yes | Yes | Conversation tokens keep their own stream; signals cover the conversation list | Chat and tool views |
| Portal | Bar and theme; it is the source of the launcher list | Yes | Signal when the registry or an app's health changes | Home page and service worker |

The monitoring page still samples metrics, because a metric is a reading taken at a time. Only its state changes are events.

## Shared UI

Every app uses shadcn/ui with the `base-nova` style and the default `@/` paths the board uses. Primitives such as the button and menu are copied from shadcn into each app. An app may change its own copies.

The parts that must match across apps come from a registry in the kit repository. shadcn's GitHub registries need only a `registry.json` at the repository root, and an item can be pinned to a tag or commit.

| Item | Contents |
|---|---|
| `theme` | shadcn's variable names with light and dark values taken from the board's palette |
| `app-launcher` | The nine-dot menu |
| `theme-button` | The light and dark switch |
| `app-bar` | A one-row top bar with slots for the launcher, title, actions and account menu |
| `live-status` | "Updated 5 s ago" and the stale notice |

Data and behaviour live in the npm package, so the registry items hold markup only.

shadcn's variable names (`--background`, `--primary` and the rest) are the shared contract, because every shadcn component reads them. Names that mean something in one app, such as the board's priority colours, stay in that app.

An app without React does not get a second version of these parts. It loads the theme file and shows a plain link to the portal until it is moved to React.

We tested the registry step in a scratch app. A registry item built from the board's launcher installed into a new Vite app with one command, and shadcn added the button and menu it needs. The launcher and theme files arrived byte-for-byte identical to their source. The trial stopped there: type checking, the build and the page under the kit's content security policy are untested, and Phase 1 tests them.

## Launcher

The portal keeps the one list of apps. The kit's `registry apply` command already writes a row for each app, and the portal serves the rows with their health at `/api/apps`.

The kit's new `apps` module does what `launcher.tsx` does today: fetch the list, check each row, put the portal first and mark the current app. It also:

- keeps the last good list after any failure;
- reports "no portal" so the bar hides the button;
- marks an app the portal calls unhealthy, and leaves its link working.

The menu links with ordinary page loads. Apps are not embedded in frames, so deep links, the back button and each app's own security policy keep working.

## Sign-in

No app shows a login page. Access works in this order:

1. The app listens on loopback only. The kit refuses any other address.
2. Tailscale Serve publishes it inside the private network and adds `Tailscale-User-Login`. Serve removes that header from incoming requests first.
3. The app refuses a request whose host name it does not know, and a write from another site. The board does this itself. The kit has an open pull request, number 8, that adds the same guard for Python apps.
4. A write also needs the caller to be on the owner list for that host.

The kit gains one function for Node and one for Python that return the same shape, and one owner check. The board's `dispatchRefusal` becomes a call to that check.

The header proves nothing on its own. A program on the same host can call the loopback port and send any header it likes. Tailscale's documentation limits this to services on the serving device. The app records a caller without the header as `local`, and an app that starts agents or sends messages refuses `local` callers when it runs behind Serve. The board already does this.

Two cases have no identity header: a tagged device, and public traffic through Tailscale Funnel. Both get read access at most, and none of these apps should be published through Funnel.

## Live updates

The browser side is already push. The gap is on the server, where a timer decides when to look for changes.

A signal is an empty file that a writer touches. The host has one signal directory, owned by the service user with mode `0700`. A topic is a file name in it, such as `tasks` or `jobs`. Apps watch the directory and read their own source again when one of their topics is touched. The file carries no data, so a wrong or repeated signal costs one extra read and cannot inject content.

```mermaid
sequenceDiagram
    participant W as Writer
    participant S as Signal directory
    participant A as App server
    participant B as Browser
    W->>S: touch tasks
    S-->>A: file event
    A->>A: wait 250 ms, then read once
    A-->>B: state event
    B->>B: update in place
    Note over A: Slow sweep every 60 s catches a missed signal
```

Rules for the server half:

- Signals within 250 ms are merged into one read.
- A signal that arrives during a read causes one more read after it.
- A sweep reads the source every 60 s by default while a page is open. It catches changes that arrive without a signal.
- With no page open, nothing is read.

The board has three sources of change:

| Source | Trigger |
|---|---|
| A write made in the board | The server polls at once after its own successful write. Today the write clears the cache and the next timed poll sends the event |
| A `bd` command run elsewhere on the host | Beads runs `.beads/hooks/on_create`, `on_update` and `on_close` after a commit; each hook touches `tasks` |
| Rows that arrive by syncing from another host | No hook runs. The board watches the shared `change-keys.json` file described in [ADR 0016](../adr/0016-refresher-heads-from-the-shared-change-key-file.md), with the sweep behind it |

A timer still exists in the program that writes `change-keys.json`, every 15 s. One reader per host then serves every app that uses that file.

The browser half becomes one client in the kit. It takes the board's design, where one tab holds the stream and passes events to the others. HTTP/1.1 allows a browser six connections to one host name, and all the apps share one host name. Tailscale Serve offers HTTP/2, which avoids that limit, but a direct loopback page or a forwarded port does not.

## Data Model

Pseudocode for the interfaces the builders implement:

```text
apps module (browser)
  LauncherApp   { id, title, path, kind, healthy }
  watchApps(onChange) -> stop
  onChange receives { status: "ready" | "no-portal", apps: LauncherApp[] }

theme module (browser)
  readTheme() -> "dark" | "light"
  saveTheme(theme)
  applyTheme(theme)
  storage key: "app-theme"

identity module (Node and Python)
  callerIdentity(request) -> { login: string | null, source: "serve" | "local" }
  ownerRefusal(request, owners) -> string | null

signals module (Node and Python)
  watchSignals(directory, topics, onSignal) -> stop
  sendSignal(directory, topic)
  topic: ^[a-z][a-z0-9-]{0,30}$

live events (kit contract, unchanged names)
  state           { data, version, age_seconds }
  upstream-error  { error, stale, since, retry_in_ms }
```

`since` and `retry_in_ms` are new. They let the board keep its stale notice when it moves to the kit's client.

New host settings are the signal directory and the owner list. Both belong in the kit's private host binding file. The app's committed `webapp.toml` lists only its topics.

## Integration

### Modular sub-system fit

The shared parts extend an existing public package, so no new repository is needed. Each app pins a kit release and upgrades when it chooses. An app still runs without the portal: the launcher hides itself, and the app keeps its own theme and data.

### What must be checked in the other apps

A builder answers these from source before moving an app. The answers can change the order of work, and the last column says how.

| Check | Where to look | If the answer is unexpected |
|---|---|---|
| Is the page built with React 19 and Vite? | `package.json`, `vite.config.*` | Give it the theme file and a portal link; move it to React when it next needs real UI work |
| Which shadcn base does it use? | `components.json`, `@radix-ui/*` packages | Move it to Base UI first; the shared menu uses Base UI's `render` prop, which Radix lacks |
| Which kit version does it pin? | `package.json`, `pyproject.toml` | Upgrade before anything else |
| Does it use the kit's live client, or its own polling? | Search for `createLiveClient`, `EventSource`, `setInterval` | List each timer and name the event that replaces it |
| What tells it that its data changed? | Its data reader | If the data is on another host, see the trigger in [D-4](#d-4) |
| Does it accept writes, and who may write? | Route handlers | Add the owner check before the shared bar |
| Does it show content from outside, such as listings, mail or model output? | Rendering code, use of raw HTML | Apply [D-6](#d-6) before it joins the shared origin |
| Is there a sign-in gateway in front, and which identity header reaches the app? | The gateway's configuration | The identity function must know that header, or it will call every user `local` |
| Does `/api/apps` return `id`, `title`, `path`, `kind` and `health` for every row? | The portal's route | Fix the portal first |

Older documents here record the portal as React 19 and Tailwind 4 with Radix-based components, read in October 2026. Confirm that before relying on it.

## Implementation Phases

Each phase is one or more pull requests that can merge on their own. Any check on a page is made by using the page in a browser at 1280 px and 390 px wide. The builder commits a screenshot of each state, and a reviewer who did not build it judges them.

### Phase 1: Shared modules and registry in the kit

Repository: `tailnet-app-kit`.

| File | Change |
|---|---|
| `js/apps.js`, `js/apps.d.ts` | New. The data half of the board's `launcher.tsx`, with the failure rules in [Launcher](#launcher) |
| `js/theme.js`, `js/theme.d.ts` | New. The board's `theme-preference.ts` with the key `app-theme` |
| `package.json` | Export `./apps` and `./theme` |
| `registry.json`, `registry/` | New. The five items in [Shared UI](#shared-ui) |
| `js/registry-files.json` | New. A hash of each registry file, checked by a test against the files themselves |
| `src/tailnet_app_kit/contract.py`, `check.py` | A new repository clause that compares an app's shared files with the hashes of the kit version it pins |
| `template/` | React, Tailwind and shadcn in place of plain JavaScript; the shared bar; no refresh button |
| `tests/js/apps.test.js`, `tests/js/theme.test.js` | New |

- [ ] A new app rendered from the template installs all five items by tag, builds, and shows the bar.
- [ ] That page logs no content security policy error with the menu open, the theme changed and the live notice showing.
- [ ] The app list survives a 500 answer and a dropped connection. With no portal, no launcher button is drawn.
- [ ] Every control works with the keyboard alone, and the menu returns focus to its button when it closes.
- [ ] Editing one character of a shared file in an app makes the conformance check fail and name that file.

### Phase 2: Signals in the kit

Repository: `tailnet-app-kit`. Merge the open request guard first, since later phases rely on it.

| File | Change |
|---|---|
| `src/tailnet_app_kit/signals.py` | New. Watch with `watchfiles`, and a `signal` command for shell hooks |
| `js/signals.js`, `js/signals.d.ts` | New. The same over Node's directory watch |
| `src/tailnet_app_kit/live.py` | `CachedReader.notify()`; the stream waits for a signal or the sweep |
| `js/client.js` | One stream per browser, taken from the board's `shared-feed.ts` |
| `src/tailnet_app_kit/identity.py`, `js/identity.js` | New. `callerIdentity` and `ownerRefusal` |
| `src/tailnet_app_kit/declaration.py`, `generate.py`, `contract.py` | Topics, signal directory, owner list |

- [ ] A touched topic reaches an open page within 1 s.
- [ ] 100 signals sent within 250 ms cause at most 2 reads.
- [ ] A change made without a signal appears within one sweep.
- [ ] With no page open, the source is not read for 5 minutes.
- [ ] With five tabs of one app open, the server has one stream. Closing the tab that holds it moves the stream to another tab.
- [ ] A signal name containing a slash or two dots is refused.
- [ ] A write with no identity header, or with a login not on the owner list, gets 403 and changes nothing.

### Phase 3: Move the board onto the shared parts

Repository: this one.

| File | Change |
|---|---|
| `apps/web/server/heads-feed.ts` | Add `poke()`, which polls now if a page is open |
| `apps/web/server/app.ts` | Call `poke()` after a successful write, beside the existing `forget()` |
| `apps/web/server/server.ts` | Watch the `tasks` topic and the directory that holds `change-keys.json`; call `poke()` for either |
| `apps/web/client/launcher.tsx`, `theme-preference.ts` | Replace with the registry items and kit modules |
| `apps/web/client/shell.css`, `packages/web-ui/src/theme.css` | Take shared values from the kit's theme; keep the board's own names |
| `apps/web/test/shell-theme.test.ts` | Check the new direction of the token mapping |
| `apps/web/server/auth.ts` | `dispatchRefusal` calls the kit's owner check |
| `apps/web/src/live/shared-feed.ts` | Remove once the kit's client covers its tests |
| `docs/procedures/web-run.md`, `docs/adr/` | Describe the trigger and the sweep; remove the mention of pressing Refresh |

The first two rows are the best place to start. They need nothing from the kit and make a write in one tab appear at once in another.

- [ ] A task moved in one browser shows in a second browser within 1 s.
- [ ] `bd update` in a terminal shows on an open board within 2 s, with the hook installed.
- [ ] A synced change shows within 20 s while `change-keys.json` is being written, and within one sweep otherwise.
- [ ] Before and after screenshots of the bar match at both widths and in both themes, apart from intended changes.
- [ ] The existing launcher, shell and live-feed suites pass.

### Phase 4: Move the other apps

Order: the portal first, because it supplies the launcher list, then the operations page, the job page, the monitoring page and the assistant app. For each app, answer the [checks](#what-must-be-checked-in-the-other-apps), upgrade the kit, add the owner check, install the shared bar, then replace timers with signals.

- [ ] From any app, the launcher opens every other app, and the current app is marked.
- [ ] A theme chosen in one app is in effect in the next app opened.
- [ ] Each timer found by the check is gone, or is listed with the reason it stays.
- [ ] An event at the app's own source reaches its open page within 2 s.
- [ ] The conformance check passes for the app at the kit version it pins.

## Implementation Audit

| Phase | Status | Evidence |
|---|---|---|
| Phase 1 | Not started | |
| Phase 2 | Not started | |
| Phase 3 | Not started | |
| Phase 4 | Not started | |

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| All apps on one origin can act as each other. A script running in any app can call the board's write routes, and the browser labels the call same-origin | [D-6](#d-6): strict content security policy, no raw HTML from outside, and a separate host name for an app that cannot meet both |
| The kit's content security policy blocks inline styles. Base UI adds a `<style>` tag in some scroll area, select and password parts | The kit's React template sets Base UI's `disableStyleElements` and supplies those few rules in the theme file. Phase 1 tests it |
| Copied components drift between apps | Only shared items must match, and the conformance check compares them. Other copies may differ |
| Directory watching misses events on network or container-mounted file systems, as Node's documentation warns | Keep the signal directory on a local disk; the sweep covers the rest |
| Beads hooks do not fire for every kind of change | Not measured for labels, comments or dependencies. Phase 3 tests each, and the sweep covers any gap |
| A kit release breaks several apps | Each app pins a version and upgrades alone |
| shadcn's registry format changes | Items are plain source files, so they can be copied by hand or by a small script |

## Design Decisions

### Decision Summary

| # | Decision | Options Considered | Recommended (AI) | Chosen | Diverged? | Rationale | Status |
|---|----------|-------------------|------------------|--------|-----------|-----------|--------|
| D-1 | Component system | (a) shadcn/ui on Base UI, (b) Mantine, (c) Web Awesome, (d) build our own | (a) | | | Already in use, MIT, active, and each app owns its copies | `✅ Resolved by Opus architect` |
| D-2 | How shared code reaches each app | (a) kit modules plus a shadcn registry, (b) a compiled UI package, (c) a script served by the portal | (a) | | | One existing package, versions pinned per app | `✅ Resolved by Opus architect` |
| D-3 | Sign-in | (a) private network plus a shared identity check, (b) an identity proxy, (c) a login per app | (a) | | | Matches how the board works, with no new service | `✅ Resolved by Opus architect` |
| D-4 | What triggers an update | (a) signal files plus a slow sweep, (b) a message broker, (c) timers only | (a) | | | Push on change with no service to run | `✅ Resolved by Opus architect` |
| D-5 | Launcher and portal | (a) keep the registry and share the menu, (b) adopt a start-page product, (c) a portal that frames each app | (a) | | | Only (a) puts a menu inside each app and keeps deep links | `✅ Resolved by Opus architect` |
| D-6 | One origin or one per app | (a) one origin with an entry condition, (b) a host name per app | (a) | | | Keeps the shared theme and app list; the condition limits the risk | `✅ Resolved by Opus architect` |
| D-7 | How whole page sections reach each app | (a) a compiled package for sections and copied files for the frame, (b) copied files for both | (a) | (a) | No | One change to a section should reach every app | `✅ Resolved by coordinating session` |

### Decision Details

<a id="d-1"></a>

#### D-1: Component system — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-1" task="none" -->
**Context.** Six apps need the same controls. The board moved to shadcn/ui in November 2026 after its own [research](../research/beads-ui-ui-libraries-and-responsive-shell.md). This decision asks whether the other apps should follow.

##### (a) shadcn/ui on Base UI with Tailwind v4

**Pros:**
- The board already uses it, so its theme and shell can be reused.
- Both projects are MIT licensed and had releases in December 2026.
- Each app holds the source and can change it.

**Cons:**
- Upstream fixes do not arrive by themselves.
- It needs React and Tailwind in every app.
- Base UI and Radix versions of a component are not interchangeable.

##### (b) Mantine

**Pros:**
- Complete set of components from one package, updated with one version bump.
- Very active, with few open issues.

**Cons:**
- The board would be restyled again, weeks after its last move.
- Its theme system replaces the one the board shares.

##### (c) Web Awesome

**Pros:**
- Web components work with or without React.

**Cons:**
- About 1% of shadcn's weekly downloads, and some components are paid.
- The board's React shell would be rewritten.

##### (d) Build our own

**Pros:**
- Exact fit.

**Cons:**
- We would maintain accessibility and focus behaviour that free libraries already handle.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) shadcn/ui on Base UI with Tailwind v4.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-1; decision-topic=component system shared by the web apps; governs=apps:web,kit:registry; normalized-proposition=every app uses shadcn/ui on Base UI with Tailwind v4; applicability=phases:1-4; outcome-id=shadcn-base-ui; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

Many screens will depend on this choice, so the strongest upkeep and the system already in use decide it. Upstream fixes are reviewed with `shadcn add --diff` at each kit release. An app without React uses the theme file and a portal link until it is moved. An app on Radix moves to Base UI before it installs the shared bar. Confidence: high.
<!-- format-decision:end -->

---

<a id="d-2"></a>

#### D-2: How shared code reaches each app — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-2" task="none" -->
**Context.** The apps live in separate repositories, some with a Node server and some with a Python one. Shared code needs one source and a version each app controls.

##### (a) Kit modules for behaviour, a shadcn registry in the kit for markup

**Pros:**
- Uses a package the board already installs.
- Markup is compiled by the app, so Tailwind sees its classes.
- No registry server: shadcn reads the GitHub repository at a tag.

**Cons:**
- An app can edit its copy of a shared file.
- Upgrading takes two steps: the package and the files.

##### (b) A compiled UI package

**Pros:**
- One version bump upgrades everything, and copies cannot drift.

**Cons:**
- Tailwind in each app must scan the package, and the package must bundle or share Base UI.
- The kit's core would gain a React build.

##### (c) A script served by the portal

**Pros:**
- Every app updates at once.

**Cons:**
- A bad portal release breaks every app at once.
- Apps would depend on the portal to draw their own top bar.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) Kit modules for behaviour, a shadcn registry in the kit for markup.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-2; decision-topic=distribution of shared web app code; governs=kit:registry,kit:modules; normalized-proposition=the kit ships behaviour as npm modules and markup as a shadcn registry pinned by tag; applicability=phases:1-4; outcome-id=kit-registry; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

Whole page sections follow [D-7](#d-7) instead. This keeps each app independent and adds no repository. The conformance check fails when a shared file differs from the pinned version, which handles edited copies. The kit's upgrade notes give both steps as one command to run. If more than about ten items end up shared, look at (b) again. Confidence: medium, because the build and policy tests in Phase 1 have not run.
<!-- format-decision:end -->

---

<a id="d-3"></a>

#### D-3: Sign-in — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-3" task="none" -->
**Context.** The board had a sign-in page and removed it on 2026-11-30 because repeated sign-ins got in the way. Some of the apps can start agents or change data, so writes need an owner check.

##### (a) Private network access with a shared identity and owner check

**Pros:**
- No login page and no session to expire.
- No new service.

**Cons:**
- Anyone signed in to an allowed device can use the apps.
- A program on the serving host can forge the identity header.

##### (b) An identity proxy such as oauth2-proxy with Pocket ID

**Pros:**
- A real session, with a passkey or second factor.
- Works from outside the private network.

**Cons:**
- Two more services, and every app is down when either is.
- Brings back the sign-in step that was removed.

##### (c) A login in each app

**Pros:**
- No shared failure.

**Cons:**
- Six login systems to keep secure.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) Private network access with a shared identity and owner check.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-3; decision-topic=sign-in shared by the web apps; governs=kit:identity,apps:web; normalized-proposition=the private network admits users and a shared owner check guards writes; applicability=phases:2-4; outcome-id=network-identity; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

This follows the removal already made and closes the gap on writes. For a shared or lost device, the owner list limits writes and the network's administrator can remove the device; reads stay open to that device until then. A forged header needs a program already running on the host, and routes that start agents refuse callers without the header. Move to (b) if an app must be reached from outside the network. Confidence: high for the board, medium for the others until their checks are done.
<!-- format-decision:end -->

---

<a id="d-4"></a>

#### D-4: What triggers an update — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-4" task="none" -->
**Context.** The brief asks for updates pushed on events. The board's earlier decision [D-13](beads-ui-web-app-design.md#d-13) chose a timed query of store heads, since the store's own event journal does not record synced rows. This decision adds a trigger in front of that query and keeps the query.

##### (a) Signal files plus a slow sweep

**Pros:**
- A change is sent when it happens.
- A shell hook can send one with `touch`.
- Works when the app is stopped; it reads fresh data when it starts.

**Cons:**
- Works on one host only.
- Each writer must send the signal.
- A slow timer remains.

##### (b) A message broker such as NATS

**Pros:**
- Works across hosts and can replay messages.

**Cons:**
- A service, credentials and client code in every writer.

##### (c) Timers only

**Pros:**
- Nothing to build.

**Cons:**
- Does not meet the brief.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) Signal files plus a slow sweep.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-4; decision-topic=trigger for live updates in the web apps; governs=kit:signals,apps:web; normalized-proposition=writers touch a signal file, apps re-read and push over SSE, and a slow sweep catches misses; applicability=phases:2-4; outcome-id=signal-files; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

This is easy to undo, because a broker could later call the same `notify()`. The sweep covers writers that forget to signal and rows that arrive by syncing. Each app's move includes a list of its writers, so none is missed without notice. Add NATS when an app and its data source are on different hosts and a sweep is too slow for that app. Confidence: high.
<!-- format-decision:end -->

---

<a id="d-5"></a>

#### D-5: Launcher and portal — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-5" task="none" -->
**Context.** A portal and a registry exist, and the board has a menu that reads them. The choice is whether to spread that menu or adopt a product.

##### (a) Keep the registry and share the menu

**Pros:**
- Works today on the board.
- Any app is one step from any other.

**Cons:**
- We maintain the menu and the portal.
- An app that fails to load the list shows no menu.

##### (b) Adopt a start-page product such as Homepage

**Pros:**
- Maintained by others, with many widgets.

**Cons:**
- Gives a page of links and no menu inside the apps.
- A second list of apps to keep in step with the registry.

##### (c) A portal that frames each app

**Pros:**
- One bar, drawn once.

**Cons:**
- Breaks deep links and the back button unless rebuilt.
- Each app must allow framing.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) Keep the registry and share the menu.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-5; decision-topic=launcher shared by the web apps; governs=kit:apps,portal:registry; normalized-proposition=each app draws the shared launcher from the portal registry; applicability=phases:1-4; outcome-id=shared-launcher; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

The menu is one small file over a module with tests, so the upkeep is small. The module keeps the last good list, and the app keeps working with the menu hidden. Confidence: high.
<!-- format-decision:end -->

---

<a id="d-6"></a>

#### D-6: One origin or one per app — `✅ Resolved by Opus architect`

<!-- format-decision:begin id="D-6" task="none" -->
**Context.** The apps are published as paths on one host name, so the browser treats them as one site. They share storage, and any of them can call another's write routes. This was read from the board's write check, which accepts `Sec-Fetch-Site: same-origin`.

##### (a) One origin, with a condition for joining it

**Pros:**
- The theme choice and `/api/apps` work with no cross-site setup.
- One certificate and one address to remember.

**Cons:**
- A script injected into one app can write through all of them.

##### (b) A host name per app, using Tailscale Services

**Pros:**
- The browser separates the apps.

**Cons:**
- The launcher and theme need cross-site handling.
- Services need tagged hosts, and the kit's route writer handles paths only.

##### Recommendation

> **Decision:** `✅ Resolved by Opus architect` — (a) One origin, with a condition for joining it.
<!-- decision-record: chosen-option=(a); ai-family=claude; ai-model=claude-opus-5-6; ai-effort=high; ai-profile=architect -->
<!-- decision-lineage: decision-id=shared-web-app-design/D-6; decision-topic=browser origin of the web apps; governs=kit:check,portal:registry; normalized-proposition=apps share one origin if they block inline scripts and render no raw outside HTML; applicability=phases:1-4; outcome-id=one-origin; relation=different-question; related-decision-id=; supersedes=; approval-log-decision-id=; approval-actor=; approval-date=; approval-commit= -->

An app may join the shared origin if its policy allows scripts only from itself and it sanitises any outside content before display. The kit already sends that policy, and its check covers security headers. The assistant app and the job page need the closest look, because they show model output and outside listings. An app that cannot meet the condition gets its own host name through (b) and a plain link in the launcher. An injected script on the shared origin remains possible if both controls fail in one app. Confidence: medium until those two apps are read.
<!-- format-decision:end -->

---

<a id="d-7"></a>

#### D-7: How whole page sections reach each app — `✅ Resolved by coordinating session`

<!-- format-decision:begin id="D-7" task="none" -->
**Context.** A whole section, such as a review list, the curation suggestions or a dashboard tile, should appear in more than one app. One change to it should reach every app that shows it. D-2 copies files into each app, so a change needs an upgrade step there.

##### (a) A compiled package for whole sections, copied files for the frame

**Pros:**
- One source and one version, and copies cannot drift.
- A new version can reach each app through an automatic version bump.

**Cons:**
- The package has to be built, and it has to share React and the theme with each app.
- There are two ways to share, so each new item needs a choice.

##### (b) Copied files for sections too, as in D-2

**Pros:**
- One way to share everything.

**Cons:**
- Each app upgrades by hand, and a section holds far more code than a menu, so copies drift sooner.

##### Recommendation

> **Decision:** `✅ Resolved by coordinating session` — (a) A compiled package for whole sections, copied files for the frame.

The theme, launcher, theme button, app bar and live status stay as D-2 has them, because an app may adapt those. A section follows four rules:

- It gets its data through one object the app passes in, and never reads a store or an address itself.
- It holds no private data, and its tests use invented data.
- A new version reaches each app by an automatic version bump, and that app's own tests decide whether it goes in.
- It styles itself from the shared theme's variables.

The package is `packages/sections` in this repository. Its first section is `CurationReview`. The web app here reads the package from source.

A dashboard widget is a section with five more needs, agreed with the launcher's owner:

- A stable id and title that the dashboard can list.
- The sizes it supports, at least small and wide, with the host choosing one.
- A link into its app, passed in by the host like the data.
- Loading, empty and error states, and the time its data was read.
- No page-level heading, so it can sit in a card.

**Open:** how an app in another repository installs a version. npm cannot install a subfolder of a git repository, so the choice is a published package, a release tarball or a repository of its own.
<!-- format-decision:end -->

---

> **Feedback Round 1:** Your approval/feedback on each decision:
> 1. D-1:
> 2. D-2:
> 3. D-3:
> 4. D-4:
> 5. D-5:
> 6. D-6:
> 7. D-7:

## Open Questions

1. Does a sign-in gateway stand in front of any of these apps, and which header carries the user's identity through it? The kit's open request guard mentions such a gateway, and its configuration was not visible.
2. Do the assistant app and the job page display outside HTML or model output without sanitising it?
3. Which of the five unseen apps use React, and which still use Radix components?
4. Which writers feed the operations, monitoring and job pages, and do they run on the same host as the page?
5. Do Beads hooks fire for label, comment and dependency changes? The hook names cover create, update and close only.

## Approval Log

| Date | Decision | Actor | Notes |
|------|----------|-------|-------|

## Sources

All read on 2026-12-24.

- npm registry and download API: package metadata for each system in [Component systems](#component-systems)
- GitHub API: licence, stars, last push, archive flag and latest release for each project named
- [shadcn/ui: Base UI becomes the default](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- [shadcn/ui: GitHub registries](https://ui.shadcn.com/docs/registry/github)
- [shadcn/ui: registry item schema](https://ui.shadcn.com/docs/registry/registry-item-json)
- [shadcn/ui: CLI](https://ui.shadcn.com/docs/cli)
- [Base UI: content security policy](https://base-ui.com/react/utils/csp-provider)
- [Shoelace readme](https://github.com/shoelace-style/shoelace)
- [Homepage: widgets](https://gethomepage.dev/widgets/)
- [Tailscale Serve](https://tailscale.com/kb/1312/serve)
- [Tailscale Services](https://tailscale.com/kb/1552/tailscale-services)
- [Tailscale source: Serve's protocol list](https://github.com/tailscale/tailscale/blob/main/ipn/ipnlocal/cert.go)
- [MDN: EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
- [Node.js: file system watching](https://nodejs.org/api/fs.html)
- [Beads source: hooks](https://github.com/gastownhall/beads/blob/main/internal/hooks/hooks.go)

<!-- /doc:region name="overview" -->

<!-- doc:region name="decisions" kind="replaceable" -->

<!-- /doc:region name="decisions" -->

<!-- doc:region name="feedback_rounds" kind="append_only" -->

<!-- /doc:region name="feedback_rounds" -->

<!-- doc:region name="approval_log" kind="append_only" -->

<!-- /doc:region name="approval_log" -->
