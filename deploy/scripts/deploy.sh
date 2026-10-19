#!/usr/bin/env bash
# One release of the storefront: clone -> npm ci -> build -> stage -> switch -> reload -> health
# check, rolling back automatically when the new release does not answer. Run as the PM2 user.
#   bash deploy/scripts/deploy.sh [branch]
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/var/www/clearwood-storefront}"
REPO_URL="${REPO_URL:-https://github.com/Monis-70/clearwood_frontend.git}"
BRANCH="${1:-${BRANCH:-main}}"
APP_PORT="${APP_PORT:-7190}"
API_PORT="${API_PORT:-7180}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
export APP_DIR APP_PORT

ENV_FILE="$APP_DIR/shared/.env.production"
RELEASE="$APP_DIR/releases/$(date -u +%Y%m%dT%H%M%SZ)"
PREVIOUS="$(readlink -f "$APP_DIR/current" 2>/dev/null || true)"
ECOSYSTEM="$APP_DIR/current/deploy/ecosystem.config.cjs"

log() { printf '\n==> %s\n' "$*"; }

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE (copy deploy/env.production.example and fill it in)." >&2
  exit 1
fi
if ! node -e 'process.exit(+process.versions.node.split(".")[0] >= 24 ? 0 : 1)'; then
  echo "Node 24 or newer is required (found $(node -v))." >&2
  exit 1
fi
if ! curl -fsS -o /dev/null "http://127.0.0.1:${API_PORT}/ready"; then
  echo "The API is not ready on 127.0.0.1:${API_PORT}; the build prerenders pages from it." >&2
  exit 1
fi
mkdir -p "$APP_DIR/releases" "$APP_DIR/shared/static" "$APP_DIR/shared/logs"

discard_release() {
  echo "Deploy failed before the switch; removing $(basename "$RELEASE")." >&2
  rm -rf "$RELEASE"
}
trap discard_release ERR

log "Cloning ${BRANCH} into ${RELEASE}"
git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$RELEASE"
cd "$RELEASE"
ln -s "$ENV_FILE" .env.production
log "Commit $(git rev-parse --short HEAD): $(git log -1 --pretty=%s)"

log "Installing dependencies from the lockfile"
npm ci --no-audit --no-fund

log "Building (the API on loopback must be up: pages are prerendered from it)"
NODE_OPTIONS="${BUILD_NODE_OPTIONS:---max-old-space-size=2048}" npm run build

log "Staging the standalone server and its static files"
cp -r .next/static .next/standalone/.next/static
if [[ -d public ]]; then cp -r public .next/standalone/public; fi
cp -r .next/static/. "$APP_DIR/shared/static/"
# Chunks no release has shipped for 30 days are safe to drop (each deploy refreshes its own).
find "$APP_DIR/shared/static" -type f -mtime +30 -delete
trap - ERR

log "Switching current -> $(basename "$RELEASE")"
ln -sfn "$RELEASE" "$APP_DIR/current"
pm2 startOrReload "$ECOSYSTEM" --update-env

log "Health check on http://127.0.0.1:${APP_PORT}/"
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null "http://127.0.0.1:${APP_PORT}/"; then
    pm2 save
    log "Pruning old releases (keeping ${KEEP_RELEASES})"
    ls -1dt "$APP_DIR"/releases/*/ | tail -n +"$((KEEP_RELEASES + 1))" | xargs -r rm -rf
    log "Released $(basename "$RELEASE")"
    exit 0
  fi
  sleep 2
done

echo "The new release did not answer on :${APP_PORT}." >&2
if [[ -n "$PREVIOUS" && -d "$PREVIOUS" ]]; then
  log "Rolling back to $(basename "$PREVIOUS")"
  ln -sfn "$PREVIOUS" "$APP_DIR/current"
  pm2 startOrReload "$ECOSYSTEM" --update-env
  rm -rf "$RELEASE"
fi
exit 1
