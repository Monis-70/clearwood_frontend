#!/usr/bin/env bash
# Points current at the previous release (or the one named) and reloads PM2.
#   bash deploy/scripts/rollback.sh [release-folder-name]
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/var/www/clearwood-storefront}"
export APP_DIR

# shellcheck source=deploy/scripts/use-node.sh
source "$(dirname "${BASH_SOURCE[0]}")/use-node.sh"
CURRENT="$(readlink -f "$APP_DIR/current")"

if [[ -n "${1:-}" ]]; then
  TARGET="$APP_DIR/releases/$1"
else
  TARGET="$(ls -1dt "$APP_DIR"/releases/*/ | sed 's:/*$::' | grep -vxF "$CURRENT" | head -n 1 || true)"
fi
if [[ -z "$TARGET" || ! -d "$TARGET" ]]; then
  echo "No release to roll back to. Available:" >&2
  ls -1t "$APP_DIR/releases" >&2
  exit 1
fi

ln -sfn "$TARGET" "$APP_DIR/current"
pm2 startOrReload "$APP_DIR/current/deploy/ecosystem.config.cjs" --update-env
pm2 save
echo "current -> $(basename "$TARGET")"
