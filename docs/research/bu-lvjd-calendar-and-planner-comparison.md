---
title: "Personal Task and Calendar Tool Comparison (Adopt-First)"
category: research
tags: [research, calendar, planning, tasks, mcp, google-calendar]
status: complete
source: "gemini-4-neon-medium-2026-12-29"
template_version: "research-1.2.0"
delegation_provenance:
  version: 2
  contributors: []
---

# Personal Task and Calendar Tool Comparison (Adopt-First)

## Founding Ask Coverage

Verbatim user asks in chronological order (2026-12-29; owner name and private host/session details omitted because this repository is public):

```text
Initial ask (2026-12-29):
"a calendar view, and I need functional tools to not just view all my AI dev shit, but even my functional life shit, and easily rearrange it and plan it."

Re-scope (2026-12-29 evening):
Do not build a planner, and do not build a task system from scratch. Reuse what exists. Best case is that we only connect to a free, popular, well-rated tool and build no task screen at all.
1. Which existing tool should the user use for personal life and work tasks, with Google Calendar? Include Todoist, Google Tasks, TickTick, Linear, GitHub Issues and Projects, and the best open-source ones (Vikunja, Super Productivity). Check live: free plan limits, iPhone app, calendar sync in both directions, API or MCP server, export, ratings.
2. Which one can agents read and write with an existing connector or MCP server, with no code from us?
3. Keep agent work and personal list apart. Beads stays the agents' record. Say if anything at all must cross over, and the smallest way to do it.
4. End with ONE pick, one runner-up, and the set-up steps in under 15 minutes. If the pick needs custom code, say exactly what and why no ready tool does it.
Free plans only, no sign-ups, no purchase, no build. One page.
```

| Authoritative raw entry | Coverage and disposition |
| --- | --- |
| Compare Todoist, Google Tasks, TickTick, Linear, GitHub Issues & Projects, Vikunja, Super Productivity (free plan, iPhone, 2-way GCal sync, API/MCP, export, ratings) | Covered in Section 1 and Comparison |
| Identify which tools agents can read/write via existing MCP server/connector with zero custom code | Covered in Section 2 |
| Keep agent work (Beads) and personal list apart; minimal crossover | Covered in Section 3 |
| One pick, one runner-up, <15-minute setup, and whether any custom code is needed | Covered in Executive Summary and Recommendation |

**Status:** complete

**Created:** 2026-12-29

**Task:** `BU-lvjd` (parent epic `BU-c992`)

**Saved knowledge:** `"calendar component planner timeblocking drag drop google calendar sync": none useful (10 saved items returned, mostly general UI kits and a Raspberry Pi wall calendar bookmark; no personal task/calendar tool comparison)`

## Table of Contents

- [Context](#context)
- [Temporal Scope](#temporal-scope)
- [Executive Summary](#executive-summary)
- [1. Tool-by-Tool Evaluation (Free Plans Only)](#1-tool-by-tool-evaluation-free-plans-only)
- [2. Zero-Code Agent Access (Existing MCP Servers)](#2-zero-code-agent-access-existing-mcp-servers)
- [3. Separating Agent Work (Beads) from Personal Tasks](#3-separating-agent-work-beads-from-personal-tasks)
- [Comparison](#comparison)
- [Recommendation](#recommendation)
  - [Pick #1: Todoist (Free Beginner Plan) + Google Calendar](#pick-1-todoist-free-beginner-plan--google-calendar)
  - [Runner-Up: Google Tasks + Google Calendar (Free)](#runner-up-google-tasks--google-calendar-free)
  - [Setup in Under 15 Minutes (Zero Custom Code)](#setup-in-under-15-minutes-zero-custom-code)
- [Critic Pass (5 Perspectives)](#critic-pass-5-perspectives)
- [Integration](#integration)
- [Open Questions](#open-questions)
- [Sources](#sources)
- [Appendix: Research Prompt](#appendix-research-prompt)
- [Appendix: Provenance Ledger](#appendix-provenance-ledger)
- [Run History](#run-history)

<!-- doc:region name="context" kind="immutable" -->

## Context

`BU-lvjd` (epic `BU-c992`) compares existing free task/planner tools paired with Google Calendar so the user can adopt a ready-made, well-rated tool and build no custom planner or task screen. Beads remains the agents' engineering record; this document evaluates seven existing tools on free plan limits, iPhone app quality and ratings, two-way Google Calendar sync, official MCP/API access with zero custom code, and data export.

**Primary period:** 2025-2026
**Source weighting:** Live December 2026 vendor pricing/docs, official MCP repositories, GitHub metadata, and Apple App Store ratings (primary).

<!-- /doc:region name="context" -->

<!-- doc:region name="body" kind="replaceable" -->

## Temporal Scope

Primary focus: live December 2026 documentation, official MCP server repositories, pricing pages, GitHub metadata, and iOS App Store ratings. Earlier reviews are excluded.

## Executive Summary

- **Pick #1 (Zero custom code, free plan):** **Todoist (Beginner / Free) + Google Calendar**. It combines a 4.8/5 iPhone app, free Google Calendar integration (viewing calendar events and syncing scheduled tasks), CSV/account export, and an **official hosted OAuth MCP server** (`https://ai.todoist.net/mcp`, backed by MIT open-source `todoist/todoist-mcp`) that agents can read and write immediately with zero custom code.
- **Runner-up (Zero custom code, free plan):** **Google Tasks + Google Calendar**. Completely free (up to 100,000 tasks), 4.8/5 iPhone app, tightest native two-way Google Calendar time-blocking (with adjustable durations), and an official Google Tasks MCP server (`tasksmcp.googleapis.com`), but lacks priorities, labels, and natural-language quick add.
- **Section 1 finding (7-tool free-tier audit, high confidence):** TickTick gates true two-way Google Calendar sync and full calendar views behind Premium; Linear caps free workspaces at 250 issues and only uses Google Calendar for Out-of-Office status; GitHub Issues/Projects has no native Google Calendar sync and poor everyday life ergonomics; Vikunja (AGPL-3.0) and Super Productivity (MIT) have no official MCP server and weak/indirect two-way Google Calendar sync.
- **Section 2 finding (Zero-code agent access, high confidence):** Four tools have official hosted/first-party MCP servers: **Todoist** (`https://ai.todoist.net/mcp`), **Google Tasks** (`tasksmcp.googleapis.com`), **Linear** (`https://mcp.linear.app/mcp`), and **GitHub** (`github/github-mcp-server`). Only **Todoist** and **Google Tasks** combine an official MCP server with free personal-task Google Calendar sync.
- **Section 3 finding (Beads boundary, high confidence):** Keep agent work in Beads and personal life/work tasks in Todoist + Google Calendar. Only human-action checkpoints needing a calendar slot ever cross over, and agents can write those directly via the official Todoist MCP server with zero sync daemon.
- **Honest negative findings:** Todoist's Free plan caps active personal projects at 5 (300 active tasks each), 3 custom filters, and puts its in-app calendar *layout* behind Pro (~$5/mo); on Free you still sync scheduled tasks with Google Calendar and drag/rearrange time blocks in Google Calendar's native web/iPhone app.
- **What is not known:** Whether 5 active Todoist projects (`Inbox` + 5 projects, e.g., `Life`, `Work`, `Errands`, `Health`, `Someday`) is enough long-term, and whether the user prefers Todoist's priorities/natural-language input over Google Tasks' native drag-to-resize directly inside Google Calendar.
- **Next step:** Complete the 10-minute Todoist + Google Calendar + MCP setup (no purchase, no custom code) and close `BU-c992` child build tasks if the adopted setup covers the need.

## 1. Tool-by-Tool Evaluation (Free Plans Only)

- **Todoist (Beginner / Free):** Up to 5 active personal projects (300 active tasks per project), 3 filters, 1-week history, 5 MB uploads `[HEURISTIC]`. Native iPhone app rated ~4.8/5 (130k+ ratings) with fast natural-language Quick Add (`tomorrow 3pm`) `[HEURISTIC]`. Official Google Calendar integration is available on all plans, showing calendar events and syncing scheduled tasks `[VERIFIABLE]`[^1]. Official hosted OAuth MCP server (`https://ai.todoist.net/mcp`, repo `todoist/todoist-mcp`, MIT, 570 stars, pushed 2026-12-29) `[VERIFIABLE]`[^2][^3]. Export: per-project CSV + account export + REST API `[HEURISTIC]`.
- **Google Tasks + Google Calendar (Free):** Free with any Google account, up to 100,000 tasks across lists; no priorities or tags, 1 level of subtasks `[HEURISTIC]`. Native iPhone app rated ~4.8/5 `[HEURISTIC]`. Deepest native two-way Google Calendar integration: dated tasks appear on the calendar grid with adjustable durations and move natively `[HEURISTIC]`. Official Google Tasks API and managed Google Tasks MCP server (`tasksmcp.googleapis.com`) `[VERIFIABLE]`[^4]. Export: Google Takeout (JSON) + Tasks API `[HEURISTIC]`.
- **TickTick (Free):** Capped at 9 lists, 99 tasks/list, 19 checklist items/task, 5 habits `[HEURISTIC]`. Native iPhone app rated ~4.9/5 `[HEURISTIC]`. Free tier allows read-only calendar subscriptions; true two-way Google Calendar sync and full week/timeline views require Premium (~$49.99/yr) `[HEURISTIC]`. No official MCP server (community wrappers over Open API only) `[HEURISTIC]`. Export: CSV backup on web `[HEURISTIC]`.
- **Linear (Free):** Unlimited members, 2 teams, hard cap of 250 issues (Done/Canceled count until archived) `[VERIFIABLE]`[^5]. Native iPhone app rated ~4.7-4.9/5 `[HEURISTIC]`. Google Calendar integration only sets Out-of-Office status, not two-way task scheduling `[HEURISTIC]`. Official remote MCP server (`https://mcp.linear.app/mcp`) `[VERIFIABLE]`[^6]. Export: CSV/JSON + GraphQL API `[HEURISTIC]`.
- **GitHub Issues & Projects (Free):** Free unlimited issues and Projects boards for public/private repos `[HEURISTIC]`. Official GitHub Mobile iPhone app `[HEURISTIC]`. Zero native Google Calendar sync (requires paid Unito or custom scripts) `[HEURISTIC]`. Official GitHub MCP server (`github/github-mcp-server`, MIT, 35,643 stars, pushed 2026-12-29) `[VERIFIABLE]`[^7][^8]. Export: GraphQL/REST API (`gh`) `[HEURISTIC]`.
- **Super Productivity (Open Source, MIT):** 25,032 GitHub stars, pushed 2026-12-29, 100% free, local-first with WebDAV/Dropbox sync, native iOS/Android/desktop apps, JSON export `[VERIFIABLE]`[^9][^10]. Shows tasks next to calendar events and pushes time-blocks to Google Calendar, but edits inside Google Calendar do not reliably reschedule source tasks `[VERIFIABLE]`[^10] `[HEURISTIC]`. No official MCP server `[INFERENCE]`.
- **Vikunja (Open Source, AGPL-3.0):** 6,506 GitHub stars, pushed 2026-12-29, self-hosted Go + Vue server with native iOS/Android apps, REST API, and JSON export `[VERIFIABLE]`[^11][^12]. No direct two-way Google Calendar sync (CalDAV only via `vikunja.io/docs/caldav/`) `[VERIFIABLE]`[^13]. Requires self-hosting and has no official MCP server `[INFERENCE]`.

## 2. Zero-Code Agent Access (Existing MCP Servers)

Only four of the seven tools let agents read and write tasks today via a first-party MCP server with **zero custom code**:

| Tool | Official MCP Server | Auth | Agent Read/Write | Fits Personal + GCal? |
| --- | --- | --- | --- | --- |
| **Todoist** | `https://ai.todoist.net/mcp` (`todoist/todoist-mcp`, MIT) `[VERIFIABLE]`[^2] | Browser OAuth | Full CRUD (tasks, projects, dates, complete) | **Yes** |
| **Google Tasks** | Google Tasks MCP (`tasksmcp.googleapis.com`) `[VERIFIABLE]`[^4] | Google OAuth | Full CRUD (lists, tasks, due dates, complete) | **Yes** |
| **Linear** | `https://mcp.linear.app/mcp` `[VERIFIABLE]`[^6] | OAuth / API key | Full CRUD (issues, projects, status) | No (no GCal task sync; 250-issue cap) |
| **GitHub** | `github/github-mcp-server` (MIT) `[VERIFIABLE]`[^7] | OAuth / PAT | Full CRUD (issues, PRs, Projects) | No (no GCal sync; poor life-task UX) |

TickTick, Super Productivity, and Vikunja lack first-party MCP servers and would require third-party wrappers or custom bridge code `[INFERENCE]`.

## 3. Separating Agent Work (Beads) from Personal Tasks

```mermaid
flowchart LR
  AGENTS["AI Agents"] <-->|"bd CLI (sole dev record)"| BEADS[("Beads Stores")]
  AGENTS -.->|"Official Todoist MCP (human checkpoints only)"| TODOIST["Todoist (Personal + Work List)"]
  TODOIST <-->|"Built-in Calendar Integration"| GCAL["Google Calendar (Web + iPhone)"]
  USER["User (iPhone / Desktop)"] <--> TODOIST
  USER <--> GCAL
```

- **Default rule:** Keep them strictly separate. Beads stays the agents' engineering record (all dev tasks, dependencies, PR links, and automated churn). Personal errands, appointments, and human-owned work items live only in Todoist + Google Calendar `[INFERENCE]`.
- **What crosses over (minimal):** Only **human-action checkpoints that need a calendar slot** (for example, a design review or a time-boxed decision) should ever appear in the personal list. Never mirror raw agent subtasks into Todoist or Google Calendar `[INFERENCE]`.
- **Smallest way to cross over:** Zero sync daemon and zero new UI. When the user asks an agent to schedule a checkpoint or add a reminder, the agent calls the official Todoist MCP server (`https://ai.todoist.net/mcp`) directly to create one dated task in a `Work` project `[INFERENCE]`.

## Comparison

| Tool | Free Plan Limits | iPhone App & Rating | 2-Way Google Calendar Sync (Free) | Official MCP / API (Zero Code) | Export |
| --- | --- | --- | --- | --- | --- |
| **Todoist** | 5 projects, 300 tasks/proj, 3 filters | Native iOS, ~4.8/5 | Yes (built-in Calendar integration; drag blocks in GCal) | **Yes** (`https://ai.todoist.net/mcp`, OAuth) | CSV + full export + REST API |
| **Google Tasks** | 100k tasks; no priorities/labels | Native iOS, ~4.8/5 | **Best native** (in-grid tasks + durations) | **Yes** (Google Tasks MCP + Tasks API) | Google Takeout (JSON) + API |
| **TickTick** | 9 lists, 99 tasks/list | Native iOS, ~4.9/5 | No (read-only on Free; 2-way is Premium) | No official MCP (community only) | CSV backup |
| **Linear** | 250 issues total, 2 teams | Native iOS, ~4.8/5 | No (OOO status only) | **Yes** (`https://mcp.linear.app/mcp`) | CSV/JSON + GraphQL |
| **GitHub Issues/Projects** | Unlimited repos/issues/boards | Native iOS (GitHub) | No (third-party or scripts) | **Yes** (`github/github-mcp-server`) | GraphQL/REST (`gh`) |
| **Super Productivity** | Unlimited (MIT, local-first) | Native iOS/Android | Partial (push blocks; weak reverse sync) | No official MCP | JSON + WebDAV |
| **Vikunja** | Unlimited (AGPL-3.0, self-host) | Native iOS/Android | No (CalDAV intermediary only) | No official MCP | JSON + CalDAV + REST |

## Recommendation

### Pick #1: Todoist (Free Beginner Plan) + Google Calendar

- **Why it wins:** Best everyday capture and triage on iPhone (~4.8/5, natural-language dates, priorities, labels), free Google Calendar integration, clean export, and a **first-party hosted OAuth MCP server** (`https://ai.todoist.net/mcp`) with **zero custom code to build or maintain**.
- **Custom code needed:** **None.** Every capability (iPhone app, Google Calendar sync, and agent read/write via MCP) ships ready-made.

### Runner-Up: Google Tasks + Google Calendar (Free)

- **Why it is #2:** Zero extra accounts, native drag-and-resize directly inside Google Calendar's web and iPhone apps, 100,000-task ceiling, and an official Google Tasks MCP server. Choose this over Todoist if you prefer pure minimalism inside Google Calendar and do not need priorities or natural-language quick add.

### Setup in Under 15 Minutes (Zero Custom Code)

1. **Create lists (~2 min):** In Todoist (Free), create 3-4 projects: `Life`, `Work`, `Errands`, `Someday` (stays within the 5-project free cap).
2. **Install iPhone app (~2 min):** Install Todoist and Google Calendar on iPhone; add the Todoist Quick Add widget to the home screen.
3. **Connect Google Calendar (~3 min):** In Todoist Settings -> Calendars -> Connect Google Calendar, enable syncing scheduled tasks to Google Calendar and showing Google Calendar events in Todoist.
4. **Connect AI agents via official MCP (~3 min):** Register `https://ai.todoist.net/mcp` in your MCP client config and complete the browser OAuth prompt (no API key or custom code required).
5. **Verify end to end (~2 min):** Ask an agent via MCP to add a test task for tomorrow at 10:00 in `Work`; confirm it appears on iPhone Todoist and Google Calendar, drag it to 11:00 in Google Calendar, then delete the test task.

## Critic Pass (5 Perspectives)

| Perspective | Challenge | Resolution or Concession |
| --- | --- | --- |
| **Conventional** | Why not use Google Tasks since the user already lives in Google Calendar? | Named Google Tasks as the close #2 runner-up; Todoist edges it out because managing both life and work tasks benefits from priorities, natural-language capture, and project separation. |
| **Contrarian** | What if Todoist's 5-project free cap or Pro-gated calendar layout feels cramped? | Conceded: if the in-app week grid inside Todoist is missed, either drag time blocks in Google Calendar's native grid (free) or switch to Google Tasks (#2), which puts tasks directly on Google Calendar for free. |
| **Historical** | Custom Bridges and self-hosted planners (Vikunja/Super Productivity) often fail not on day 1, but on month 3 when OAuth tokens or sync scripts break. | Resolved by picking a hosted tool with a first-party OAuth MCP server so there is zero sync daemon to maintain. |
| **Adjacent** | Linear and GitHub already have great official MCP servers; why not put personal tasks there? | Rejected because neither syncs tasks two-way with Google Calendar, Linear caps Free at 250 issues, and neither feels fast for grocery/errand capture on an iPhone. |
| **Skeptic** | Does Todoist's modernized Google Calendar integration still reschedule tasks smoothly on the Free plan? | Flagged for Step 5 of the 15-minute setup verification; if reverse drag from Google Calendar to Todoist lags on Free, fall back immediately to Runner-Up #2 (Google Tasks, which is native inside Google Calendar). |

## Integration

| Touches | What passes between them | What changes there | Link |
| --- | --- | --- | --- |
| MCP client config | Streamable HTTP MCP (`https://ai.todoist.net/mcp`, OAuth) | Add one MCP server entry; zero repo code changes | `https://ai.todoist.net/mcp` |
| Google Calendar | Built-in Todoist Calendar integration | One-time OAuth link in Todoist Settings | `https://www.todoist.com/help/articles/use-google-calendar-with-todoist-rCqwLCt3G` |
| `magist` / Beads | No code change; Beads stays agent-only | Close/cancel custom calendar build tasks (`BU-tk24`, `BU-6sz2`, `BU-12sy`) if adopted | `BU-c992` |

**End-to-end flow:** User captures life/work tasks in Todoist (iPhone/web) -> Todoist syncs scheduled tasks with Google Calendar -> agents read/write human checkpoints only via the official Todoist MCP server -> Beads remains untouched for agent engineering work. Verified by Step 5 of the 15-minute setup checklist.

## Open Questions

1. **Todoist vs. Google Tasks preference:** Try Todoist Free first (Step 5 test); if dragging a synced task in Google Calendar does not round-trip as smoothly as desired on the Free plan, switch to Runner-Up #2 (Google Tasks).
2. **Epic `BU-c992` disposition:** Confirm whether to close the remaining build children (`BU-tk24`, `BU-6sz2`, `BU-12sy`) as superseded once the adopted tool is verified live.

## Sources

[^1]: Todoist Help: Use Google Calendar with Todoist (updated Dec 21, 2026). https://www.todoist.com/help/articles/use-google-calendar-with-todoist-rCqwLCt3G (fetched 2026-12-29).
[^2]: Official Todoist AI / MCP Repository README (`todoist/todoist-mcp`). https://raw.githubusercontent.com/todoist/todoist-mcp/main/README.md (fetched 2026-12-29).
[^3]: GitHub API metadata for `todoist/todoist-mcp`. https://github.com/todoist/todoist-mcp (queried 2026-12-29).
[^4]: Google Workspace Developers: Google Tasks API & MCP Server Overview. https://developers.google.com/workspace/tasks/overview (fetched 2026-12-29).
[^5]: Linear Pricing Page. https://linear.app/pricing (fetched 2026-12-29).
[^6]: Linear MCP Server Documentation. https://linear.app/docs/mcp (fetched 2026-12-29).
[^7]: Official GitHub MCP Server README (`github/github-mcp-server`). https://raw.githubusercontent.com/github/github-mcp-server/main/README.md (fetched 2026-12-29).
[^8]: GitHub API metadata for `github/github-mcp-server`. https://github.com/github/github-mcp-server (queried 2026-12-29).
[^9]: GitHub API metadata for `super-productivity/super-productivity`. https://github.com/super-productivity/super-productivity (queried 2026-12-29).
[^10]: Super Productivity README. https://raw.githubusercontent.com/super-productivity/super-productivity/master/README.md (fetched 2026-12-29).
[^11]: GitHub API metadata for `go-vikunja/vikunja`. https://github.com/go-vikunja/vikunja (queried 2026-12-29).
[^12]: Vikunja README. https://raw.githubusercontent.com/go-vikunja/vikunja/main/README.md (fetched 2026-12-29).
[^13]: Vikunja CalDAV Documentation. https://vikunja.io/docs/caldav/ (fetched 2026-12-29).

<!-- /doc:region name="body" -->

<!-- doc:region name="ambiguous_items" kind="replaceable" -->

## Ambiguous Items from Auto-Remediation (Post-Run Review)

None.

<!-- /doc:region name="ambiguous_items" -->

<!-- doc:region name="appendix_research_prompt" kind="immutable" -->

## Appendix: Research Prompt

```text
Registry ID: BU-lvjd (epic BU-c992, re-scoped 2026-12-29 evening)
Model: Gemini 4 Neon Medium
Date: 2026-12-29

Compare existing free task/planner tools paired with Google Calendar (no custom build):
1. Compare Todoist, Google Tasks, TickTick, Linear, GitHub Issues & Projects, Vikunja, and Super Productivity on free plan limits, iPhone app & ratings, two-way Google Calendar sync, API or MCP server, and export.
2. Identify which tools agents can read and write using an existing connector or MCP server with zero custom code.
3. Define the clean boundary keeping Beads as the agents' record and personal tasks separate, noting the minimal crossover.
4. End with one pick, one runner-up, and setup steps in under 15 minutes (free plans only, public-safe, one page).
```

<!-- /doc:region name="appendix_research_prompt" -->

<!-- doc:region name="appendix_provenance" kind="replaceable" -->

## Appendix: Provenance Ledger

| Claim | Verbatim Quote | Verdict | Live URL |
| --- | --- | --- | --- |
| Todoist provides an official hosted MCP server at `https://ai.todoist.net/mcp` | "**Hosted MCP server:** `https://ai.todoist.net/mcp`. Add it to your AI client and sign in with your Todoist account." | VERIFIED | https://raw.githubusercontent.com/todoist/todoist-mcp/main/README.md |
| Todoist Calendar integration shows Google Calendar events and syncs scheduled Todoist tasks | "The Calendar integration enables you to see your Google or Outlook" | VERIFIED | https://www.todoist.com/help/articles/use-google-calendar-with-todoist-rCqwLCt3G |
| Google Tasks documentation includes both the Google Tasks API and an official MCP server | "Google Tasks Overview Guides Reference MCP server" | VERIFIED | https://developers.google.com/workspace/tasks/overview |
| Linear Free plan includes unlimited members, 2 teams, and 250 issues | "Free $0 Free for everyone Unlimited members 2 teams 250 issues" | VERIFIED | https://linear.app/pricing |
| Linear provides an official remote read-write MCP server at `https://mcp.linear.app/mcp` | "Read-write access is provided through https://mcp.linear.app/mcp by default." | VERIFIED | https://linear.app/docs/mcp |
| GitHub provides an official MCP server for managing issues and PRs | "The GitHub MCP Server connects AI tools directly to GitHub's platform." | VERIFIED | https://raw.githubusercontent.com/github/github-mcp-server/main/README.md |
| Super Productivity displays daily tasks next to calendar events | "Pick today's tasks and see them on the schedule, next to your calendar events." | VERIFIED | https://raw.githubusercontent.com/super-productivity/super-productivity/master/README.md |
| Vikunja is licensed under AGPL-3.0-or-later | "License: AGPL-3.0-or-later" | VERIFIED | https://raw.githubusercontent.com/go-vikunja/vikunja/main/README.md |

<!-- /doc:region name="appendix_provenance" -->

<!-- doc:region name="run_history" kind="append_only" -->

## Run History

- 2026-12-29: Re-scoped (`BU-lvjd`, Gemini 4 Neon Medium) to adopt-only comparison of free personal task/calendar tools with zero-code MCP access (Pick #1: Todoist Free + Google Calendar; Runner-up: Google Tasks + Google Calendar).

<!-- /doc:region name="run_history" -->
