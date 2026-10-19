#!/usr/bin/env bash
# One-time server preparation (run with sudo): the release layout owned by the PM2 user, the
# certbot webroot, the renewal hook that reloads nginx, and PM2 log rotation.
#   sudo APP_USER=deploy bash deploy/scripts/server-setup.sh
set -Eeuo pipefail

APP_USER="${APP_USER:-${SUDO_USER:-$(whoami)}}"
APP_DIR="${APP_DIR:-/var/www/clearwood-storefront}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

mkdir -p "$APP_DIR/releases" "$APP_DIR/shared/static" "$APP_DIR/shared/logs" /var/www/certbot
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
# nginx (www-data) serves shared/static directly, so the path must be traversable.
chmod 755 "$APP_DIR" "$APP_DIR/shared" "$APP_DIR/shared/static"

if [[ ! -f "$APP_DIR/shared/.env.production" ]]; then
  install -m 600 -o "$APP_USER" -g "$APP_USER" "$HERE/env.production.example" \
    "$APP_DIR/shared/.env.production"
  echo "Created $APP_DIR/shared/.env.production from the example: fill in the real values."
fi

install -D -m 755 "$HERE/certbot/reload-nginx.sh" \
  /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

sudo -u "$APP_USER" -H bash -lc 'pm2 install pm2-logrotate >/dev/null \
  && pm2 set pm2-logrotate:max_size 20M >/dev/null \
  && pm2 set pm2-logrotate:retain 14 >/dev/null \
  && pm2 set pm2-logrotate:compress true >/dev/null'

echo "Server ready: $APP_DIR (owner $APP_USER), certbot webroot /var/www/certbot, renewal hook installed."
