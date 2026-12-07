#!/usr/bin/env bash
# Read-only production check of the storefront, the admin and the API on the VPS: are uploaded
# images reachable and allowed by each site's CSP, which pages answer, and how fast admin edits
# reach the storefront. It changes nothing and prints no secret.
#   WWW_HOST=www.example.com ADMIN_HOST=admin.example.com bash deploy/scripts/verify-production.sh
# Optional: APEX_HOST, API_PORT (7180), APP_PORT (7190),
#           BACKEND_ENV (path of the API's .env; only non-secret keys are read),
#           STOREFRONT_ENV (the storefront's .env.production; its revalidation secret is compared
#           with the API's, never printed), SCHEME=http for a dry run against a local build.
set -uo pipefail

: "${WWW_HOST:?set WWW_HOST, e.g. www.example.com}"
ADMIN_HOST="${ADMIN_HOST:-}"
APEX_HOST="${APEX_HOST:-}"
API_PORT="${API_PORT:-7180}"
APP_PORT="${APP_PORT:-7190}"
BACKEND_ENV="${BACKEND_ENV:-}"
STOREFRONT_ENV="${STOREFRONT_ENV:-/var/www/clearwood-storefront/shared/.env.production}"
SCHEME="${SCHEME:-https}"
SITE="${SCHEME}://${WWW_HOST}"
API="http://127.0.0.1:${API_PORT}/api/v1"
FAILS=0
WARNS=0

pass() { printf 'PASS  %s\n' "$*"; }
warn() { printf 'WARN  %s\n' "$*"; WARNS=$((WARNS + 1)); }
fail() { printf 'FAIL  %s\n' "$*"; FAILS=$((FAILS + 1)); }
info() { printf 'INFO  %s\n' "$*"; }
status_of() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }
origin_of() { sed -E 's#^(https?://[^/]+).*#\1#'; }

echo "== API"
ready="$(curl -s --max-time 10 "http://127.0.0.1:${API_PORT}/ready")"
case "$ready" in
  *'"status":"ready"'*) pass "API ready on 127.0.0.1:${API_PORT}" ;;
  *'"status":"degraded"'*) warn "API degraded (Redis down?): $ready" ;;
  *) fail "API not ready on 127.0.0.1:${API_PORT}: ${ready:-no answer}" ;;
esac
if grep -q '"driver":"redis"' <<<"$ready"; then
  pass "shared Redis cache (an admin edit reaches every PM2 worker at once)"
else
  warn "cache is not Redis: each PM2 worker keeps its own copy, so edits show unevenly"
fi

echo "== Media URLs the API hands out"
payloads=""
for path in "/catalog/categories/tree" "/catalog/new-arrivals?limit=8" "/catalog/best-sellers?limit=8" \
  "/content/banners?placement=FOOTER&device=DESKTOP" "/content/banners?placement=HOME_HERO&device=DESKTOP" \
  "/content/home?device=DESKTOP"; do
  payloads+="$(curl -s --max-time 20 "${API}${path}")"$'\n'
done
media_urls="$(grep -oE '"url":"https?://[^"]+\.(webp|avif|jpe?g|png|gif)"' <<<"$payloads" | cut -d'"' -f4 | sort -u)"
if [[ -z "$media_urls" ]]; then
  warn "no image URL in the tree, rails, banners or home (nothing uploaded yet?)"
else
  info "$(wc -l <<<"$media_urls") image URLs; origins:"
  media_origins="$(origin_of <<<"$media_urls" | sort -u)"
  while read -r origin; do
    case "$origin" in
      *localhost* | *127.0.0.1*) fail "$origin - browsers cannot load it: set PUBLIC_MEDIA_BASE_URL (or MEDIA_CDN_BASE_URL) to the public https origin, restart the API" ;;
      http://*) fail "$origin - plain http on an https site is blocked as mixed content" ;;
      *) pass "$origin" ;;
    esac
  done <<<"$media_origins"
  checked=0
  while read -r url && ((checked < 6)); do
    checked=$((checked + 1))
    answer="$(curl -s -o /dev/null -w '%{http_code} %{content_type}' --max-time 20 "$url")"
    case "$answer" in
      "200 image/"*) pass "loads: ${url##*/}" ;;
      *) fail "does not load ($answer): $url" ;;
    esac
  done < <(awk 'NR % 7 == 1' <<<"$media_urls")
fi

csp_check() {
  local host="$1" label="$2" csp img
  csp="$(curl -sI --max-time 20 "${SCHEME}://${host}/" | tr -d '\r' | grep -i '^content-security-policy:' | head -n 1)"
  if [[ -z "$csp" ]]; then
    warn "$label: no Content-Security-Policy header on ${SCHEME}://${host}/"
    return
  fi
  img="$(grep -oE 'img-src[^;]*' <<<"$csp")"
  info "$label $img"
  [[ -z "${media_origins:-}" ]] && return
  while read -r origin; do
    if [[ "$origin" == "${SCHEME}://${host}" || " $img " == *" $origin "* ]]; then
      pass "$label CSP allows images from $origin"
    else
      fail "$label CSP blocks images from $origin (storefront: CLEARWOOD_MEDIA_ORIGINS, then redeploy; admin: MEDIA_HOSTS, then render-nginx.sh full)"
    fi
  done <<<"$media_origins"
}

echo "== Content-Security-Policy"
csp_check "$WWW_HOST" "storefront"
if [[ -n "$ADMIN_HOST" ]]; then csp_check "$ADMIN_HOST" "admin"; else info "ADMIN_HOST not set: admin CSP not checked"; fi

echo "== Storefront pages"
[[ "$(status_of "$SITE/")" == "200" ]] && pass "/ answers 200" || fail "/ does not answer 200"
tree="$(curl -s --max-time 20 "${API}/catalog/categories/tree")"
rail="$(curl -s --max-time 20 "${API}/catalog/new-arrivals?limit=1")"
product="$(grep -oE '"slug":"[^"]+"' <<<"$rail" | head -n 1 | cut -d'"' -f4)"
for path in /collections /search /cart /checkout /wishlist /track-order /contact-us /about-us; do
  code="$(status_of "$SITE$path")"
  case "$code" in
    200) pass "$path -> 200" ;;
    404) warn "$path -> 404 (page not built yet, or no such record)" ;;
    *) fail "$path -> $code" ;;
  esac
done
[[ "$(status_of "$SITE/_cw/status")" == "404" ]] && pass "/_cw/status is not public" || fail "/_cw/status is public"
# Every form posts to /_cw/{family}/{action}, with or without JavaScript (D58): nginx passes those
# (13A, D79). An empty POST is refused by the handler itself, never with nginx's 404.
code="$(status_of -X POST "$SITE/_cw/auth/login")"
[[ "$code" != "404" ]] && pass "the forms reach the storefront (/_cw/auth/login -> $code)" || fail "/_cw/auth/login -> 404: nginx blocks the forms (deploy/nginx/storefront.conf.template)"

# Category URLs are decided in the storefront's proxy, which asks the API's resolver: these fail
# when the proxy cannot reach the API (CLEARWOOD_API_ORIGIN) or nginx rewrites the Host header.
echo "== Catalog routes"
root="$(grep -oE '"slug":"[^"]+"' <<<"$tree" | head -n 1 | cut -d'"' -f4)"
nested="$(grep -oE '"path":"[^"/]+/[^"]+"' <<<"$tree" | head -n 1 | cut -d'"' -f4)"
if [[ -z "$root" ]]; then
  warn "the category tree is empty: no live category to check"
else
  code="$(status_of "$SITE/$root")"
  [[ "$code" == "200" ]] && pass "live category /$root -> 200" || fail "live category /$root -> $code (can the storefront reach the API? CLEARWOOD_API_ORIGIN)"
fi
code="$(status_of "$SITE/products")"
[[ "$code" == "200" ]] && pass "/products -> 200" || fail "/products -> $code"
# Product pages are decided in the proxy too (Prompt 06): live -> 200, unknown -> 404.
if [[ -z "$product" ]]; then
  warn "no product in the new-arrivals rail: the product page was not checked"
else
  code="$(status_of "$SITE/products/$product")"
  [[ "$code" == "200" ]] && pass "live product /products/$product -> 200" || fail "live product /products/$product -> $code (can the storefront reach the API? CLEARWOOD_API_ORIGIN)"
fi
code="$(status_of "$SITE/products/no-such-product-$RANDOM")"
[[ "$code" == "404" ]] && pass "unknown product -> 404" || fail "unknown product -> $code (expected 404)"
code="$(status_of "$SITE/no-such-page-$RANDOM")"
[[ "$code" == "404" ]] && pass "unknown path -> 404" || fail "unknown path -> $code (expected 404)"
if [[ -z "$nested" ]]; then
  warn "no nested category in the tree: the 301 for nested paths was not checked"
else
  answer="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "$SITE/$nested")"
  expected="$SITE/${nested##*/}"
  [[ "$answer" == "301 $expected" ]] && pass "nested /$nested -> 301 /${nested##*/}" || fail "nested /$nested answered '$answer', expected '301 $expected' (nginx must pass Host and X-Forwarded-Proto)"
fi

# CMS pages live at the root and are decided in the proxy too (Prompt 07): a live page -> 200,
# /pages/{slug} -> 301 /{slug}; an unknown root path -> 404 is checked just above. The live page
# comes from the API's own sitemap of pages.
echo "== Content pages"
home_blocks="$(curl -s --max-time 20 "${API}/content/home?device=DESKTOP" | grep -oE '"anchorId"' | wc -l | tr -d ' ')"
info "the CMS home has ${home_blocks:-0} live block(s); with none that renders, / shows the fallback home"
cms_page="$(curl -s --max-time 20 "http://127.0.0.1:${API_PORT}/sitemap-pages.xml" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g; s#^https?://[^/]+##' | grep -E '^/[^/]+$' | head -n 1)"
if [[ -z "$cms_page" ]]; then
  warn "the API's sitemap lists no live CMS page: no content page was checked"
else
  code="$(status_of "$SITE$cms_page")"
  [[ "$code" == "200" ]] && pass "live CMS page $cms_page -> 200" || fail "live CMS page $cms_page -> $code (can the storefront reach the API? CLEARWOOD_API_ORIGIN)"
  answer="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "$SITE/pages$cms_page")"
  [[ "$answer" == "301 $SITE$cms_page" ]] && pass "/pages$cms_page -> 301 $cms_page" || fail "/pages$cms_page answered '$answer', expected '301 $SITE$cms_page'"
fi
for path in /faq /help /stores; do
  code="$(status_of "$SITE$path")"
  [[ "$code" == "200" ]] && pass "$path -> 200" || fail "$path -> $code"
done

# Search (Prompt 08): a word from a live product's name -> 200 and never indexed. Each run is one
# real search: the backend writes one query-log row (admin Search insights), as for a shopper.
echo "== Search"
word="$(grep -oE '"name":"[^"]+"' <<<"$rail" | head -n 1 | cut -d'"' -f4 | tr 'A-Z' 'a-z' | grep -oE '[a-z]{4,}' | head -n 1)"
if [[ -z "$word" ]]; then
  warn "no product name in the new-arrivals rail: /search was not checked"
else
  page="$(curl -s --max-time 30 -w '\n%{http_code}' "$SITE/search?q=$word")"
  code="$(tail -n 1 <<<"$page")"
  if [[ "$code" != "200" ]]; then
    fail "/search?q=$word -> $code"
  elif grep -q '<meta name="robots" content="noindex, follow"' <<<"$page"; then
    pass "/search?q=$word -> 200, noindex"
  else
    fail "/search?q=$word -> 200 without noindex (search pages must never be indexed)"
  fi
fi

# Cart and wishlist (Prompt 09): personal pages, read per request with the shopper's cookies. They
# must never be indexed nor cached publicly (a shared cache would show one shopper's cart to
# another), and a visit without cookies creates nothing (no cw_cart cookie is set). Read-only.
echo "== Cart and wishlist"
for path in /cart /wishlist; do
  answer="$(curl -s --max-time 30 -D - "$SITE$path" | tr -d '\r')"
  code="$(head -n 1 <<<"$answer" | grep -oE ' [0-9]{3}' | head -n 1 | tr -d ' ')"
  cache="$(grep -i '^cache-control:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
  if [[ "$code" != "200" ]]; then
    fail "$path -> ${code:-no answer}"
    continue
  fi
  if grep -q '<meta name="robots" content="noindex, nofollow"' <<<"$answer"; then
    pass "$path -> 200, noindex"
  else
    fail "$path -> 200 without noindex (personal pages must never be indexed)"
  fi
  if grep -qiE 'public|s-maxage' <<<"$cache"; then
    fail "$path Cache-Control '$cache' is public: a shared cache could serve one shopper's page to another"
  elif grep -qiE 'private|no-store' <<<"$cache"; then
    pass "$path Cache-Control: $cache"
  else
    fail "$path Cache-Control '${cache:-none}': expected private or no-store"
  fi
  if grep -qi '^set-cookie: cw_cart=' <<<"$answer"; then
    fail "$path set a cw_cart cookie for a visitor without one (a read must create nothing)"
  else
    pass "$path sets no cookie for a new visitor"
  fi
done

# Sign-in and the account (Prompt 10): the login page answers 200 and is never indexed; /account
# without cookies is a redirect to the login decided by the proxy (D54); neither may be cached
# publicly (a shared cache must never keep a personal page, nor its redirect). Read-only.
echo "== Sign-in and the account"
answer="$(curl -s --max-time 30 -D - "$SITE/account/login" | tr -d '\r')"
code="$(head -n 1 <<<"$answer" | grep -oE ' [0-9]{3}' | head -n 1 | tr -d ' ')"
cache="$(grep -i '^cache-control:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
if [[ "$code" == "200" ]] && grep -q '<meta name="robots" content="noindex, nofollow"' <<<"$answer"; then
  pass "/account/login -> 200, noindex"
else
  fail "/account/login -> ${code:-no answer}, or without noindex"
fi
if grep -qiE 'public|s-maxage' <<<"$cache" || ! grep -qiE 'private|no-store' <<<"$cache"; then
  fail "/account/login Cache-Control '${cache:-none}': expected private or no-store, never public"
else
  pass "/account/login Cache-Control: $cache"
fi
answer="$(curl -s --max-time 30 -D - -o /dev/null "$SITE/account" | tr -d '\r')"
code="$(head -n 1 <<<"$answer" | grep -oE ' [0-9]{3}' | head -n 1 | tr -d ' ')"
location="$(grep -i '^location:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
cache="$(grep -i '^cache-control:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
if [[ "$code" =~ ^30[1278]$ ]] && grep -qE '/account/login\?next=%2Faccount$' <<<"$location"; then
  pass "/account without cookies -> $code $location"
else
  fail "/account without cookies -> ${code:-no answer} ${location:-} (expected a redirect to /account/login?next=%2Faccount)"
fi
if grep -qiE 'public|s-maxage' <<<"$cache" || ! grep -qiE 'private|no-store' <<<"$cache"; then
  fail "/account redirect Cache-Control '${cache:-none}': expected private or no-store, never public"
else
  pass "/account redirect Cache-Control: $cache"
fi

# Checkout and tracking (Prompt 11, B11): /checkout without cookies has nothing to check out and
# must never answer public (a 307 to /cart decided by the proxy, D58, or a 200 that is noindex and
# private); /track-order answers 200, noindex, never public (D61). Read-only: nothing is placed.
echo "== Checkout and tracking"
answer="$(curl -s --max-time 30 -D - "$SITE/checkout" | tr -d '\r')"
code="$(head -n 1 <<<"$answer" | grep -oE ' [0-9]{3}' | head -n 1 | tr -d ' ')"
location="$(grep -i '^location:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
cache="$(grep -i '^cache-control:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
if [[ "$code" =~ ^30[1278]$ ]] && grep -qE '^/cart$|/cart$' <<<"$location"; then
  pass "/checkout without cookies -> $code $location"
elif [[ "$code" == "200" ]] && grep -q '<meta name="robots" content="noindex, nofollow"' <<<"$answer"; then
  pass "/checkout without cookies -> 200, noindex"
else
  fail "/checkout without cookies -> ${code:-no answer} ${location:-} (expected a redirect to /cart, or 200 noindex)"
fi
if grep -qiE 'public|s-maxage' <<<"$cache" || ! grep -qiE 'private|no-store' <<<"$cache"; then
  fail "/checkout Cache-Control '${cache:-none}': expected private or no-store, never public"
else
  pass "/checkout Cache-Control: $cache"
fi
answer="$(curl -s --max-time 30 -D - "$SITE/track-order" | tr -d '\r')"
code="$(head -n 1 <<<"$answer" | grep -oE ' [0-9]{3}' | head -n 1 | tr -d ' ')"
cache="$(grep -i '^cache-control:' <<<"$answer" | head -n 1 | cut -d' ' -f2-)"
if [[ "$code" == "200" ]] && grep -q '<meta name="robots" content="noindex, nofollow"' <<<"$answer"; then
  pass "/track-order -> 200, noindex"
else
  fail "/track-order -> ${code:-no answer}, or without noindex"
fi
if grep -qiE 'public|s-maxage' <<<"$cache" || ! grep -qiE 'private|no-store' <<<"$cache"; then
  fail "/track-order Cache-Control '${cache:-none}': expected private or no-store, never public"
else
  pass "/track-order Cache-Control: $cache"
fi

echo "== Sitemap and robots"
robots="$(curl -s --max-time 20 "$SITE/robots.txt")"
sitemap_line="$(grep -i '^sitemap:' <<<"$robots" | head -n 1)"
case "$sitemap_line" in
  *"$SITE/"*) pass "robots.txt: $sitemap_line" ;;
  *) fail "robots.txt sitemap line is '${sitemap_line:-missing}' (the API's SITEMAP_BASE_URL must be $SITE)" ;;
esac
locs="$(curl -s --max-time 30 "$SITE/sitemap.xml" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g')"
for index in $(grep -E 'sitemap[^/]*\.xml$' <<<"$locs"); do
  locs+=$'\n'"$(curl -s --max-time 30 "$index" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g')"
done
pages="$(grep -vE 'sitemap[^/]*\.xml$' <<<"$locs" | grep -E '^https?://' | sort -u)"
total="$(grep -c . <<<"$pages")"
missing=0
sampled=0
while read -r url; do
  [[ -z "$url" ]] && continue
  sampled=$((sampled + 1))
  [[ "$(status_of "$url")" == "404" ]] && missing=$((missing + 1))
done < <(awk 'NR % 10 == 1' <<<"$pages" | head -n 25)
if ((total == 0)); then
  warn "the sitemap lists no page URL (or its index points at another host)"
elif ((missing > 0)); then
  warn "sitemap lists $total URLs; $missing of $sampled sampled answer 404 (search engines are told to crawl pages that do not exist)"
else
  pass "sitemap lists $total URLs; $sampled sampled all answer"
fi

echo "== Freshness after an admin edit"
reval="$(status_of -X POST -H 'content-type: application/json' -d '{"tags":["settings"]}' "http://localhost:${APP_PORT}/_cw/revalidate")"
case "$reval" in
  401) pass "/_cw/revalidate exists (secret configured): an edit can be pushed live at once" ;;
  404) warn "/_cw/revalidate is off (no CLEARWOOD_REVALIDATE_SECRET): edits wait up to 5 minutes" ;;
  *) warn "/_cw/revalidate answered $reval on localhost:${APP_PORT}" ;;
esac
info "the API calls it after every admin write once its STOREFRONT_REVALIDATE_URL and STOREFRONT_REVALIDATE_SECRET are set (docs/DEPLOY.md step 4); without them product cards refresh within ~1 minute, menus/categories/banners/settings within ~5"

echo "== TLS and redirects"
http_redirect="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "http://${WWW_HOST}/")"
[[ "$http_redirect" == 301\ https://* ]] && pass "http -> $http_redirect" || fail "http://${WWW_HOST}/ answered '$http_redirect'"
if [[ -n "$APEX_HOST" ]]; then
  apex="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "https://${APEX_HOST}/")"
  [[ "$apex" == "301 $SITE/" ]] && pass "apex -> $SITE/" || fail "https://${APEX_HOST}/ answered '$apex'"
fi
expiry="$(echo | openssl s_client -connect "${WWW_HOST}:443" -servername "$WWW_HOST" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null)"
[[ -n "$expiry" ]] && info "certificate ${expiry}" || warn "could not read the TLS certificate"
policy="$(curl -sI --max-time 20 "$SITE/api/v1/settings/public" | tr -d '\r' | grep -i '^ratelimit-policy:' | head -n 1)"
info "API rate limit seen by shoppers: ${policy:-no RateLimit-Policy header}"

if [[ -n "$BACKEND_ENV" && -r "$BACKEND_ENV" ]]; then
  echo "== API settings (non-secret keys only)"
  value() { grep -E "^$1=" "$BACKEND_ENV" | tail -n 1 | cut -d= -f2- | sed -E 's/^["'\'']|["'\'']$//g'; }
  for key in NODE_ENV STORAGE_DRIVER PUBLIC_MEDIA_BASE_URL MEDIA_CDN_BASE_URL LOCAL_UPLOAD_DIR CACHE_DRIVER \
    TRUST_PROXY SITEMAP_BASE_URL WEB_ORIGIN ADMIN_ORIGIN CORS_ORIGINS SEED_DEMO MAIL_DRIVER OTP_DRIVER \
    PAYMENT_DRIVER SHIPPING_DRIVER STOREFRONT_REVALIDATE_URL; do
    info "$key=$(value "$key")"
  done
  reval_url="$(value STOREFRONT_REVALIDATE_URL)"
  if [[ -z "$reval_url" ]]; then
    warn "STOREFRONT_REVALIDATE_URL is empty: admin edits wait for the storefront's caches (1-5 minutes)"
  elif [[ "$reval_url" != "http://localhost:${APP_PORT}/_cw/revalidate" ]]; then
    warn "STOREFRONT_REVALIDATE_URL is $reval_url; expected http://localhost:${APP_PORT}/_cw/revalidate"
  else
    pass "the API pushes admin edits to $reval_url"
  fi
  if [[ -n "$reval_url" && -r "$STOREFRONT_ENV" ]]; then
    # Compared in memory only; neither value is printed.
    api_secret="$(value STOREFRONT_REVALIDATE_SECRET)"
    app_secret="$(grep -E '^CLEARWOOD_REVALIDATE_SECRET=' "$STOREFRONT_ENV" | tail -n 1 | cut -d= -f2- | sed -E 's/^["'\'']|["'\'']$//g')"
    if [[ -n "$api_secret" && "$api_secret" == "$app_secret" ]]; then
      pass "STOREFRONT_REVALIDATE_SECRET equals the storefront's CLEARWOOD_REVALIDATE_SECRET"
    else
      fail "STOREFRONT_REVALIDATE_SECRET differs from the storefront's CLEARWOOD_REVALIDATE_SECRET (every push answers 401)"
    fi
    unset api_secret app_secret
  fi
  [[ "$(value TRUST_PROXY)" == "loopback" ]] || warn "TRUST_PROXY is not 'loopback': behind nginx every shopper shares one rate-limit bucket"
  upload_dir="$(value LOCAL_UPLOAD_DIR)"
  if [[ "$(value STORAGE_DRIVER)" != "s3" && "${upload_dir:-./storage/uploads}" != /* && "${upload_dir:-./storage/uploads}" != [A-Za-z]:/* ]]; then
    warn "LOCAL_UPLOAD_DIR is relative (${upload_dir:-./storage/uploads}): uploads live inside the API checkout; move them to an absolute path that is backed up"
  fi
  if [[ "$(value PUBLIC_MEDIA_BASE_URL)" == *localhost* && -z "$(value MEDIA_CDN_BASE_URL)" ]]; then
    fail "PUBLIC_MEDIA_BASE_URL points at localhost"
  fi
fi

echo
echo "Summary: ${FAILS} FAIL, ${WARNS} WARN"
((FAILS == 0))
