#!/usr/bin/env bash
# Renders the storefront's nginx config from deploy/nginx/*.template, tests it and reloads nginx.
#   sudo WWW_HOST=www.example.com APEX_HOST=example.com bash deploy/scripts/render-nginx.sh bootstrap
#   sudo WWW_HOST=www.example.com APEX_HOST=example.com bash deploy/scripts/render-nginx.sh full
set -Eeuo pipefail

MODE="${1:-full}"
: "${WWW_HOST:?set WWW_HOST, e.g. www.example.com}"
: "${APEX_HOST:?set APEX_HOST, e.g. example.com}"
APP_DIR="${APP_DIR:-/var/www/clearwood-storefront}"
APP_PORT="${APP_PORT:-7190}"
API_PORT="${API_PORT:-7180}"
TEMPLATES="$(cd "$(dirname "${BASH_SOURCE[0]}")/../nginx" && pwd)"
SITE=/etc/nginx/sites-available/clearwood-storefront.conf

render() {
  sed -e "s|__WWW_HOST__|${WWW_HOST}|g" \
    -e "s|__APEX_HOST__|${APEX_HOST}|g" \
    -e "s|__APP_DIR__|${APP_DIR}|g" \
    -e "s|__APP_PORT__|${APP_PORT}|g" \
    -e "s|__API_PORT__|${API_PORT}|g" "$1"
}

mkdir -p /var/www/certbot /etc/nginx/snippets
case "$MODE" in
  bootstrap)
    render "$TEMPLATES/storefront-bootstrap.conf.template" > "$SITE"
    ;;
  full)
    if [[ ! -f "/etc/letsencrypt/live/${WWW_HOST}/fullchain.pem" ]]; then
      echo "No certificate for ${WWW_HOST} yet: run the bootstrap config and certbot first." >&2
      exit 1
    fi
    render "$TEMPLATES/tls.conf.template" > /etc/nginx/snippets/clearwood-storefront-tls.conf
    render "$TEMPLATES/storefront.conf.template" > "$SITE"
    ;;
  *)
    echo "usage: render-nginx.sh bootstrap|full" >&2
    exit 2
    ;;
esac

ln -sfn "$SITE" /etc/nginx/sites-enabled/clearwood-storefront.conf
nginx -t
systemctl reload nginx
echo "nginx: '${MODE}' storefront config is live for ${WWW_HOST} and ${APEX_HOST}"
