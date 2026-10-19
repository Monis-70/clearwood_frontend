#!/usr/bin/env bash
# Sourced by deploy.sh and rollback.sh. Makes sure `node` is 24+ for the build and for PM2's
# interpreter, switching through nvm when the system Node is older, so the Node the API runs on
# is never touched. Exports NODE_BIN, which deploy/ecosystem.config.cjs uses as the interpreter.

NODE_MIN=24
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }

PM2_BIN="$(command -v pm2 || true)"

if (( $(node_major) < NODE_MIN )); then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ -s "$NVM_DIR/nvm.sh" ]]; then
    set +eu
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh" --no-use
    nvm use "$NODE_MIN" >/dev/null 2>&1
    set -eu
  fi
fi

if (( $(node_major) < NODE_MIN )); then
  cat >&2 <<EOF
Node ${NODE_MIN} or newer is required (found $(node -v 2>/dev/null || echo none)).
Install it next to the system Node, without changing what the API runs on:
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
  source ~/.nvm/nvm.sh && nvm install ${NODE_MIN}
Then run this script again.
EOF
  exit 1
fi

# pm2 may live under a Node that nvm just switched away from: keep it reachable.
if ! command -v pm2 >/dev/null 2>&1 && [[ -n "$PM2_BIN" ]]; then
  PATH="$PATH:$(dirname "$PM2_BIN")"
fi

NODE_BIN="$(command -v node)"
export NODE_BIN
echo "Using Node $(node -v) at ${NODE_BIN}"
