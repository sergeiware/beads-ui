# Tasks onboarding

Use the deployed Tasks page at desktop and phone widths, in light and dark mode.
Capture each state and have an independent reviewer judge the screenshots before
release. Live review must block every mutation. Practise edits, dispatches and
failure recovery only against isolated fixture stores and fixture receivers.

- live-metrics: true
- url: projects
- url: backlog
- url: sprints
- url: roadmap
- url: analytics
- url: review
- url: queue
- url: sessions
- Counts, task order, data age and connection status can change without a click.
  A changed number alone does not prove that navigation or an edit worked.
- Open the Board without cookies or a login. Check the title, data age, store
  selector, current view, sidebar, launcher, Search, theme and Account controls.
  Open and close the phone drawer and desktop sidebar; test pinned preferences,
  the overflow menu and keyboard focus after navigation. Use the launcher links
  and return. Follow Account's Usage guide link. Exercise Appearance, theme and
  single-key shortcut settings, including unavailable preference storage.
- Open Search by its button, Ctrl K and Cmd K. Search views, stores, tasks and
  commands, choose a result, and close with Escape. Verify that typing in an edit
  field or composer never invokes a single-key command.
- Open Projects. Check deployment scope, source ages, source status, store links,
  aggregate links, Review, held-item and session destinations. Type in Filter
  projects, reach No store matches the filter, and clear it. Verify source ages and data update through the shared feed without a refresh control. Capture loading, empty held/session lists, unavailable,
  stale, failed and partially readable sources. A failed source is not an empty
  store. A cross-store link must retain the store it names.
- On Board, inspect status columns, task cards, priority, owner and work limits.
  Open a task by its link and return. On an isolated copy, move a card by drag,
  Move to and the command palette; change priority and owner, reorder within a
  column when ranking is enabled, and test the same operations by keyboard and
  touch. Opening Close must collect its class and reason; cancel it as well as
  confirming it. A stale write must show a conflict and restore the actual value.
- Open Backlog. Check priority/rank/age ordering, task links, status, priority,
  owner, sprint controls and rank movement. On Sprints, select a sprint or Backlog,
  switch Board/List, move work between sprints and verify URL selection survives
  navigation. Capture genuinely empty data and initial loading separately; if
  either has no distinct visible state, record that gap rather than inventing one.
- Open Roadmap. Check dependency links and open the linked task. Open Analytics,
  change the weeks and sprint selections and inspect throughput, cycle time,
  cumulative flow, burndown, aging work and available cost/token evidence. Open
  Sessions and inspect task links, queue failures and hosted session status.
  With several stores open, these single-store views must explain the need to
  choose one. Capture unavailable analytics history and hosted status distinctly
  from zero work or no sessions.
- Open Queue. Change its blocked selection and the filters it renders; open a
  result and return. Check that query parameters, store scope and selected filters
  survive navigation. Capture no matches, per-store failures and total failure.
- Open Review. Check initial Reading the review queue, read time, automatic feed updates,
  Keyboard shortcuts and its settings. Exercise the rendered priority, impact,
  blocked, repository and outcome filters, sorting, pagination, manual ordering
  and keyboard selection. Expand a held item and task details, follow task links,
  and return without losing filters or position. Capture empty, filtered-empty,
  loading, read failure, missing held configuration and partial source failures.
- On an isolated copy, exercise decision options, answers, unblock, prompts,
  target and skill choices, cancel, pending and refused actions, dispatch progress,
  held delivery and Deliver now when offered. Confirm a draft only on that copy.
  Pending or refused delivery must never appear as successful execution. Verify
  double submission and stale answers do not duplicate the change.
- In Review's curation section, inspect suggestions and issue details. On the
  isolated copy, exercise the decision controls it actually renders, including
  refusal and stale suggestions. Capture loading, no suggestions and source errors.
- Open task detail from each available view. Inspect fields, Markdown, comments,
  dependency/task links, the owner picker, prompt composer and handoff progress.
  If the same task key exists in several stores, use the store chooser links.
  Capture missing task, failed task read, failed comments and failed owner lookup.
  Open held detail from an existing link and inspect its body and option card;
  capture body, option and source failures. Do not invent a task or held-item URL
  in live QA. Use fixture links to exercise these states safely.
- On Board, inspect outcome evidence and its Review links when present. Follow
  each link and verify only matching labelled work is selected. Distinguish fresh,
  stale, unverified, unavailable and absent outcome evidence.
- Interrupt only the isolated copy's stream and upstream. Verify SSE, polling
  fallback at the declared interval, retained last data, stale notice, increasing
  retry delay and recovery without reload. Return from hidden/offline/back-forward
  cache states and verify one refetch with scroll and expanded items retained.
  Browser refresh reloads the page. Installed-mode pull-down refetches from the top;
  ordinary browser mode adds no gesture. A new offline visit shows no saved data.
  Real iPhone behaviour remains unconfirmed until checked on an actual iPhone.
- Follow all visible links at both widths. Verify wide tables, charts, long task
  titles, menus, dialogs and the keyboard remain usable without hidden controls.
  Capture initial, empty, stale, error and recovered states at both widths.
- Security checks separately measure every mutation from `/openapi.json`.
  `GET /api/auth/write` is a read-only identity/Origin probe, not a UI control.
  It must refuse missing identity and admit the configured probe path. Every browser
  mutation refuses missing gateway identity before JSON is parsed. Every route
  class refuses a foreign Origin. Remote receiver and MCP writes require their
  own valid bearer token and need no browser Origin or tailnet identity. The gateway's rewritten Host may differ from the browser's allowed
  Origin. Existing loopback credential callers must keep working.

Verify Projects and Review update through the shared feed, including polling
fallback and recovery. Do not treat Board-only tests as evidence for every view.
