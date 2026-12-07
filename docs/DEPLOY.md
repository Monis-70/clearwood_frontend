# Deploying the storefront (VPS, nginx, PM2, Let's Encrypt)

Production runbook. Everything runs on the existing VPS next to the API; the repository stays
free of hosts and secrets (gate G-G), so the domain only appears here and in the server's files.

```
Browser ── https://www.clearwoodfurnitures.shop ──► nginx :443 (TLS, Let's Encrypt)
                                                      ├─ /api/*            → API      127.0.0.1:7180 (same origin, D11)
                                                      ├─ /media/*          → API      127.0.0.1:7180
                                                      ├─ /_next/static/*   → disk     /var/www/clearwood-storefront/shared/static
                                                      ├─ /_cw/{cart,wishlist,auth,account,checkout}/{action}
                                                      │                    → Next.js  (the forms' handlers, D58)
                                                      ├─ /_cw/* (the rest) → 404 (internal only)
                                                      └─ everything else   → Next.js  localhost:7190 (PM2 "clearwood-storefront")
https://clearwoodfurnitures.shop and http://*   ──► 301 → https://www.clearwoodfurnitures.shop
```

Release layout (atomic switch, instant rollback):

```
/var/www/clearwood-storefront/
├── kit/                     a checkout of the repo, used to run deploy/scripts/*
├── releases/<UTC stamp>/    one clean clone + build per deploy (last 5 kept)
├── current -> releases/…    what PM2 runs
└── shared/
    ├── .env.production      secrets and origins (chmod 600, never in git)
    ├── static/              every release's /_next/static, served by nginx
    └── logs/                PM2 logs (rotated by pm2-logrotate)
```

Run everything below as the Linux user that already runs the API under PM2 (`pm2 ls` shows it).
A dedicated non-root user is preferable; root works.

## 1. Check the server (once)

```bash
node -v                                    # the system Node (the API's); the storefront needs 24+ (see below)
pm2 -v && nginx -v && git --version
pm2 ls                                     # the API is online
curl -fsS http://127.0.0.1:7180/ready && echo "API OK"
sudo nginx -T 2>/dev/null | grep -n server_name   # nothing else may claim the apex or www
free -h                                    # the build needs about 2 GB of RAM + swap
```

Install only what is missing:

```bash
# Node 24 NEXT TO the system Node, so the API keeps running on its own version (nvm, per user).
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.nvm/nvm.sh && nvm install 24
node -v     # v24.x here only; `deactivate`/a new shell shows the system Node again

sudo apt-get install -y git nginx certbot
sudo npm install -g pm2     # only if pm2 is missing

# Less than 4 GB of RAM: add 2 GB of swap for the build.
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Repository access

Public repository: nothing to do. Private repository: give the server a read-only deploy key.

```bash
ssh-keygen -t ed25519 -C "clearwood-storefront-deploy" -f ~/.ssh/clearwood_frontend -N ""
cat ~/.ssh/clearwood_frontend.pub
# GitHub → Monis-70/clearwood_frontend → Settings → Deploy keys → Add (read-only), paste the key.
cat >> ~/.ssh/config <<'EOF'
Host github-clearwood-frontend
  HostName github.com
  User git
  IdentityFile ~/.ssh/clearwood_frontend
  IdentitiesOnly yes
EOF
echo 'export REPO_URL=git@github-clearwood-frontend:Monis-70/clearwood_frontend.git' >> ~/.bashrc
source ~/.bashrc
```

## 3. Prepare the server (once)

```bash
sudo mkdir -p /var/www/clearwood-storefront
sudo chown "$USER":"$USER" /var/www/clearwood-storefront
git clone "${REPO_URL:-https://github.com/Monis-70/clearwood_frontend.git}" /var/www/clearwood-storefront/kit
cd /var/www/clearwood-storefront/kit
sudo APP_USER="$USER" bash deploy/scripts/server-setup.sh
```

## 4. Production environment (once)

```bash
openssl rand -hex 32          # copy it for CLEARWOOD_REVALIDATE_SECRET
openssl rand -base64 48       # copy it for CLEARWOOD_INTERNAL_TOKEN
nano /var/www/clearwood-storefront/shared/.env.production
```

```
NODE_ENV=production
CLEARWOOD_API_ORIGIN=http://127.0.0.1:7180
CLEARWOOD_MEDIA_ORIGINS=https://www.clearwoodfurnitures.shop,https://api.clearwoodfurnitures.shop
NEXT_PUBLIC_SITE_URL=https://www.clearwoodfurnitures.shop
CLEARWOOD_REVALIDATE_SECRET=<the openssl value>
CLEARWOOD_INTERNAL_TOKEN=<the base64 value>
```

`CLEARWOOD_MEDIA_ORIGINS` must list every origin found in the API's media `url` fields:

```bash
curl -s http://127.0.0.1:7180/api/v1/catalog/categories/tree | grep -o '"url":"https\?://[^/"]*' | sort -u
```

Check the API's own environment too (it is configured in the backend, not here):

* `SITEMAP_BASE_URL=https://www.clearwoodfurnitures.shop` (canonicals and the sitemap agree);
* `CORS_ORIGINS` contains `https://www.clearwoodfurnitures.shop` (writes send an `Origin`);
* **one rate-limit budget per shopper** (13A, D81): the API's named limits (sign-in, codes,
  checkout, order and shipment tracking, cart writes) count per client, and the SSR token never
  exempts them. Every call to such a route goes as the shopper: from the browser through nginx's
  `/api/` location, or from the storefront's server with the shopper's address chain (the
  personal client; nothing else may send those routes). Both rely on:
  * nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` (and `X-Real-IP
    $remote_addr`) in the `/` and `/api/` locations and the forms' location
    (`deploy/nginx/storefront.conf.template`);
  * the API's `.env`: `TRUST_PROXY=loopback`, so it takes the nearest address it does not trust,
    from the right of that chain (the real client nginx appended), and a client cannot choose its
    own. `verify-production.sh` warns when it is anything else. With `TRUST_PROXY=false` every
    shopper counts as nginx or the storefront (one bucket for all), and the first to spend it
    locks out the rest;
* **instant refresh after admin edits** (backend `e591889`): every admin write that changes what
  the storefront shows makes the API call this storefront's `POST /_cw/revalidate` with the tags
  `catalog`, `nav`, `cms` and/or `settings` (coalesced, fire-and-forget). Set, in the API's `.env`:

  ```
  STOREFRONT_REVALIDATE_URL=http://localhost:7190/_cw/revalidate
  STOREFRONT_REVALIDATE_SECRET=<exactly the value of CLEARWOOD_REVALIDATE_SECRET above>
  ```

  `localhost`, not `127.0.0.1`: the storefront listens on `HOSTNAME=localhost`
  (`deploy/ecosystem.config.cjs`), and the call stays on the server (nginx answers 404 for
  `/_cw/revalidate` and every other internal `/_cw` path from the internet; only the forms'
  handlers, `/_cw/{cart,wishlist,auth,account,checkout}/{action}`, are public). The two secrets
  must be identical (32+ characters); otherwise the storefront answers 401, the API logs
  `storefront revalidation refused`, and edits wait for the cache to expire (1 to 5 minutes).
  Leave both blank to rely on expiry only. Restart the API after changing them
  (`pm2 reload clearwood-api`).
* **server renders past the per-IP limit** (BC-5, backend `bf6e12c`): every page render and the
  storefront's proxy call the API from this one machine, so they would share one client
  address's budget (`RATE_LIMIT_MAX` a minute) and a busy hour would refuse renders. The
  storefront's server sends `X-CW-Internal: <CLEARWOOD_INTERNAL_TOKEN>` on its anonymous public
  reads (never on a shopper's own calls, which count against that shopper's address), and the
  API lets such a call past its global limit only when the value equals its own
  `INTERNAL_SSR_TOKEN` **and** the connection comes from loopback; its named limits (sign-in,
  codes, cart writes, tracking) always apply. Set, in the API's `.env`:

  ```
  INTERNAL_SSR_TOKEN=<exactly the value of CLEARWOOD_INTERNAL_TOKEN above>
  ```

  nginx is loopback too, so it must drop the header from every request it forwards:
  `deploy/nginx/storefront.conf.template` has `proxy_set_header X-CW-Internal "";` in each
  location that proxies (`/api/`, `/media/`, `/`), and so must the API's own nginx site. The
  storefront itself never forwards a request that brings the header (`next.config.ts`: its
  `/api` rewrites answer 404 then). Leave both blank to count renders like any client.

## 5. DNS

Already in place: `A @ → 72.60.97.239` and `CNAME www → clearwoodfurnitures.shop`. Confirm:

```bash
dig +short clearwoodfurnitures.shop www.clearwoodfurnitures.shop   # both end in 72.60.97.239
```

## 6. TLS certificate (once; renewals are automatic)

```bash
cd /var/www/clearwood-storefront/kit
sudo WWW_HOST=www.clearwoodfurnitures.shop APEX_HOST=clearwoodfurnitures.shop \
  bash deploy/scripts/render-nginx.sh bootstrap
sudo certbot certonly --webroot -w /var/www/certbot \
  --cert-name www.clearwoodfurnitures.shop \
  -d www.clearwoodfurnitures.shop -d clearwoodfurnitures.shop \
  --email YOUR_EMAIL --agree-tos --no-eff-email
sudo certbot renew --dry-run      # proves renewal works; the hook reloads nginx after each renewal
```

## 7. First release, then the full nginx config

```bash
cd /var/www/clearwood-storefront/kit
bash deploy/scripts/deploy.sh main
sudo WWW_HOST=www.clearwoodfurnitures.shop APEX_HOST=clearwoodfurnitures.shop \
  bash deploy/scripts/render-nginx.sh full
pm2 startup systemd -u "$USER" --hp "$HOME"     # run the sudo line it prints, once
pm2 save
```

## 8. Verify

```bash
curl -sI https://clearwoodfurnitures.shop | grep -i -E '^HTTP|^location'     # 301 → www
curl -sI https://www.clearwoodfurnitures.shop | head -n 1                      # HTTP/2 200
curl -s  https://www.clearwoodfurnitures.shop/api/v1/settings/public | head -c 120; echo
curl -sI https://www.clearwoodfurnitures.shop/robots.txt | head -n 1            # 200
curl -sI https://www.clearwoodfurnitures.shop/sitemap.xml | head -n 1           # 200
curl -sI https://www.clearwoodfurnitures.shop/no-such-page | head -n 1          # 404 (branded page)
curl -sI https://www.clearwoodfurnitures.shop/_cw/status | head -n 1            # 404 (internal)
pm2 ls && pm2 logs clearwood-storefront --lines 30 --nostream
```

Then the full read-only check (it changes nothing and prints no secret; run it after every
release too):

```bash
cd /var/www/clearwood-storefront/kit
WWW_HOST=www.clearwoodfurnitures.shop ADMIN_HOST=admin.clearwoodfurnitures.shop \
APEX_HOST=clearwoodfurnitures.shop BACKEND_ENV=/path/to/the/api/.env \
  bash deploy/scripts/verify-production.sh      # ends with "Summary: 0 FAIL, n WARN"
```

Among others it checks the catalog routes, which depend on the storefront's proxy reaching the
API's path resolver (`CLEARWOOD_API_ORIGIN`): the first root category of
`/api/v1/catalog/categories/tree` answers 200, `/products` answers 200, a live product page
(`/products/{slug}`, the first new arrival) answers 200, an unknown product answers 404, an
unknown path answers 404 and a nested category path (`/{root}/{child}`, from the tree's `path`)
answers 301 to `https://www…/{child}`. Since Prompt 07 it also checks the content pages: it says
how many live blocks the CMS home has (none that renders: `/` shows the fallback home), takes the
first live CMS page from the API's `/sitemap-pages.xml` and expects 200 for it and a 301 from
`/pages/{slug}` to `/{slug}`, and expects 200 for `/faq`, `/help` and `/stores`. Since Prompt 08 it
also searches for a word from the first new arrival's name and expects `/search?q={word}` to
answer 200 with `noindex, follow` (search pages are never indexed). That one request is a real
search: the backend writes one query-log row for it, which shows in the admin's Search insights.
Since Prompt 09 it also checks the personal pages: `/cart` and `/wishlist` answer 200 with
`noindex, nofollow`, a `Cache-Control` that is `private`/`no-store` and never `public` or
`s-maxage` (a shared cache in front of the storefront would otherwise serve one shopper's cart to
another), and no `cw_cart` cookie for a visitor without one (reading a cart creates nothing).
Since Prompt 10 it also checks sign-in and the account: `/account/login` answers 200 with
`noindex, nofollow` and a `private`/`no-store` `Cache-Control`; `/account` without cookies is a
redirect (307, decided by the storefront's proxy) to `/account/login?next=%2Faccount` whose
`Cache-Control` is `private, no-store` too. Nothing in front of the storefront may cache either:
the proxy and the pages read the shopper's session cookies.
Since Prompt 11 it also checks checkout and tracking (read-only, nothing is placed): `/checkout`
without cookies is a redirect (307, the proxy) to `/cart` with a `private`/`no-store`
`Cache-Control` (a 200 that is `noindex` and private would also pass), and `/track-order` answers
200 with `noindex, nofollow` and a `Cache-Control` that is never `public`.
A 404 for a live
category, product or CMS page means the proxy cannot reach the API; a 301 to `http://` or
`localhost` means nginx is not passing `Host` and `X-Forwarded-Proto`. WARN lines for pages that
are not built yet are expected. For a dry run against a local production build:
`SCHEME=http WWW_HOST=localhost:3101 API_PORT=7181 APP_PORT=3101 bash deploy/scripts/verify-production.sh`
(TLS, robots, the media origin and `/_cw/status` lines then fail by design).

## 9. Every later release

```bash
cd /var/www/clearwood-storefront/kit && git pull --ff-only
bash deploy/scripts/deploy.sh main            # health-checked; rolls back by itself on failure
```

Roll back by hand:

```bash
bash deploy/scripts/rollback.sh               # the previous release
ls -1t /var/www/clearwood-storefront/releases # or name one: bash deploy/scripts/rollback.sh <folder>
```

Admin edits reach the storefront by themselves once the API has `STOREFRONT_REVALIDATE_URL` and
`STOREFRONT_REVALIDATE_SECRET` (step 4). Every cached read carries at least one of the four tags
the API sends (`src/lib/api/endpoints.ts`, enforced by `endpoints.test.ts`). To refresh by hand
(for example after changing the API's media URL, or while the API is not configured):

```bash
SECRET=$(grep '^CLEARWOOD_REVALIDATE_SECRET=' /var/www/clearwood-storefront/shared/.env.production | cut -d= -f2)
curl -fsS -X POST http://localhost:7190/_cw/revalidate \
  -H "x-cw-revalidate-secret: $SECRET" -H 'content-type: application/json' \
  -d '{"tags":["catalog","nav","cms","settings"]}'
```

## 10. Firewall

```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable && sudo ufw status
```

Port 7190 needs no rule: the storefront listens on localhost only.

## Troubleshooting

* **502 Bad Gateway**: the app is down. `pm2 logs clearwood-storefront`, then `pm2 restart clearwood-storefront`.
* **500 from the app with `Failed to proxy http://localhost:…` (ECONNRESET / EPROTO) in the log**:
  the server must run with `HOSTNAME=localhost` (set in `deploy/ecosystem.config.cjs`); bound to
  127.0.0.1 or 0.0.0.0, Next proxies its own rewrites as external URLs. Then `pm2 delete
  clearwood-storefront` and redeploy.
* **"Node 24 or newer is required"**: install it with nvm (step 1). `deploy.sh` and `rollback.sh`
  load nvm and switch to 24 by themselves (`deploy/scripts/use-node.sh`), and PM2 runs the app
  with that Node. If you change the Node version later: `pm2 delete clearwood-storefront`, then deploy.
* **502 Bad Gateway** right after step 7's nginx switch: the app is not running yet; finish the first deploy.
* **Build killed (out of memory)**: add swap (step 1) or `BUILD_NODE_OPTIONS=--max-old-space-size=3072`.
* **Unstyled pages or ChunkLoadError**: `ls /var/www/clearwood-storefront/shared/static`; the path
  must be readable by nginx (`server-setup.sh` sets it).
* **Certificate**: `sudo certbot certificates`; renewals run from `systemctl list-timers | grep certbot`.
* **One process only**: keep `instances: 1` in `deploy/ecosystem.config.cjs`; the page cache lives
  in memory, so a second process would not see `/_cw/revalidate` (the API's call reaches exactly
  one process, and that one alone would drop its cache). Two more things rely on it (Prompt 11):
  checkout's place runs one at a time per checkout inside the process (D60), and tracking without
  JavaScript keeps an answer's words in memory for two minutes behind a 303 (D61). The shipment
  page (13A, D80) keeps a found shipment's words the same way, two minutes by its tracking number;
  a second process would only ask the API again.
* **Admin edits still take minutes**: on the API, `grep -i 'storefront revalidation'` in its PM2
  log. `refused` with status 401 means the two secrets differ; `failed` means the URL is wrong or
  the storefront is down; nothing at all means `STOREFRONT_REVALIDATE_URL` is not set.
