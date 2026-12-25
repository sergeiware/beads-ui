---
name: run-beads-ui-web
description: Launch the beads-ui web app on a spare port with private settings and check the Board. Use to run, screenshot or verify a change to the web server, the web client or the shared core it uses.
---

# Run the beads-ui web app

This serves the real store of this repository with throwaway settings, so a deployed copy and your
own `beads-ui.toml` stay untouched. The store itself is live: look, but do not move, edit or answer
anything in the page. To test writes, use the specs in `apps/web/e2e`, which make their own stores.
[The web run guide](../../../docs/procedures/web-run.md) covers every setting.

## Settings

Needs `bd` on PATH. Run from the repository root. If your clone's `origin` is not called `beads-ui`,
change `allow_repos` to its name.

```bash
npm ci
D=$(mktemp -d) && echo "$D" && mkdir -p "$D/config/beads-ui"
cat > "$D/config/beads-ui/beads-ui.toml" <<'TOML'
[hosts]
allow_repos = ["beads-ui"]

[auth]
hosts = ["127.0.0.1", "localhost"]
origins = ["http://127.0.0.1:4995"]
dispatch_identities = ["owner@example.com"]
receiver_token = "state:receiver-tokens.json"
mcp_token = "state:mcp-token"
configured_user = "owner"
signing_key = "state:dispatch-signing-key"
signing_key_id = "demo-20260101"
trusted_keys = "state:trusted-dispatch-keys.json"
TOML
```

`signing_key_id` must look like `<host>-<yyyymmdd>`, or the server refuses to start.

## Launch

Run it as a background task and stop it when you finish. It builds the client first when the client
sources are newer than the last build.

```bash
XDG_CONFIG_HOME=$D/config XDG_STATE_HOME=$D/state node apps/web/bin/beads-ui-web.mjs --port 4995
```

It is ready when it prints `beads-ui web: beads-ui at http://127.0.0.1:4995/`.

## Check

```bash
curl -fsS http://127.0.0.1:4995/healthz
curl -fsS http://127.0.0.1:4995/api/board
```

- `/healthz` answers `"status":"ok"` with the commit you serve.
- `/api/board` has a non-empty `issues` list. The first read can take several seconds.
- Open `/` in a browser and wait for the cards. The Board shows one column per status with a count,
  and cards with an id, a title and a priority. "Loading board" means you looked too early.
- "Outcome data unavailable" and a line about hidden stores are expected with these settings.

`google-chrome --headless --screenshot` captures "Loading board", because the page keeps an event
stream open. Drive the browser over its debugging port and capture after the cards appear.

Restart the server after a change to server code. It does not reload.
