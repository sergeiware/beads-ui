#!/bin/sh
set -eu

port="${MAGIST_PORT:-4810}"
config="${XDG_CONFIG_HOME:-$HOME/.config}/magist/magist.toml"

cd /work
if [ ! -d .beads ]; then
  if [ -n "${MAGIST_REPO:-}" ] && [ ! -d .git ]; then
    git clone "$MAGIST_REPO" .
  fi
  if [ ! -d .git ]; then
    git init --quiet
  fi
  if [ ! -d .beads ]; then
    bd init --non-interactive --skip-hooks --prefix "${MAGIST_PREFIX:-work}"
  fi
fi

if [ ! -f "$config" ]; then
  mkdir -p "$(dirname "$config")"
  user="${MAGIST_USER:-owner}"
  cat > "$config" <<EOF
# Written by the container's first start (apps/web/docker/entrypoint.sh); edit it in the
# magist-home volume. docs/procedures/web-run.md, "Set up once", explains each key.
[hosts]
allow_repos = ["work"]

[auth]
hosts = ["127.0.0.1", "localhost"]
origins = ["http://127.0.0.1:${port}"]
dispatch_identities = ["${user}@localhost"]
receiver_token = "state:receiver-tokens.json"
mcp_token = "state:mcp-token"
configured_user = "${user}"
signing_key = "state:dispatch-signing-key"
signing_key_id = "compose-$(date -u +%Y%m%d)"
trusted_keys = "state:trusted-dispatch-keys.json"
EOF
fi

exec magist-web --port "$port"
