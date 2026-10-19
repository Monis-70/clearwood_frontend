#!/usr/bin/env bash
# Let's Encrypt deploy hook: runs after every successful renewal so nginx serves the new
# certificate. Installed to /etc/letsencrypt/renewal-hooks/deploy/ by server-setup.sh.
set -euo pipefail
nginx -t && systemctl reload nginx
