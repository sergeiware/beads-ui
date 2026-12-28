# magist for Claude Code

A [Beads](https://github.com/steveyegge/beads) task board inside the Claude Code terminal. `/bu`
opens a pane over the Beads store your session works in, and a band above the prompt counts the
session's own tasks by status.

This plugin is not [mantoni/magist](https://github.com/mantoni/magist), the separate web UI for
Beads that runs with `npx magist start`. This one is a Claude Code plugin: it draws in the
terminal next to your session, and its task counts follow the session that owns the work.

## Install

```sh
claude plugin marketplace add sergeiwallace/magist
claude plugin install magist@magist
```

Or load it for one session from a clone, changing no settings:

```sh
claude --plugin-dir /path/to/magist/plugins/magist
```

You need Claude Code 2.1.299 or later, `bd` 1.3.x on your `PATH`, and a repository with a Beads
store (`bd list` works there). Start the session in that repository.

## Use

- `/bu` (or `/show-magist`) opens the pane, and runs again to close it.
- The pane opens on the session's own tasks. Its nav leads to the Board, Backlog, Detail, Timeline
  and Settings views.
- The band above the prompt reads `[bd] N tasks (P in progress, B blocked, O open, D done last 24h)`.
  Every count is a button that lists those tasks under the line.
- Everything you can press is drawn between brackets, `[like this]`. A click presses it, and every
  control also has a key.

The full guide, with keys, configuration and the host refresher, is
[docs/procedures/mod-install.md](../../docs/procedures/mod-install.md). Three walk-throughs of real
tasks, from unblocking a task to planning a sprint, are in
[docs/worked-uses.md](../../docs/worked-uses.md). A short recording of the band and the pane at
work on a demo store is [docs/recording/magist-terminal.webm](../../docs/recording/magist-terminal.webm).

## Validation

`claude plugin validate plugins/magist`, run from the repository root on Claude Code 2.1.328,
passes, and so does `--strict`. The manifest and hooks validate, and the hooks module and every
file it imports type-check with no finding; the one plugin directory warning is the missing
listing icon. An excerpt of its output:

```text
Validating plugin manifest: plugins/magist/.claude-plugin/plugin.json

Validating hooks: plugins/magist/hooks/hooks.json

Plugin directory checks for plugins/magist.

⚠ Found 1 plugin directory warning:

  ❯ .claude-plugin/plugin.json icon: No icon (ICON_MISSING).

✔ Validation passed
```

The hooks check also lists every hook, Claude Code API call and environment variable the hooks
module uses. The plugin directory runs its own safety scan and policy review on top of these checks.

## License

[MIT](../../LICENSE)
