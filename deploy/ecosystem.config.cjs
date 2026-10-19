// PM2 process for the storefront (Next.js standalone server). Rendered paths come from APP_DIR.
// One fork-mode instance on purpose: the 'use cache' store is in memory, so a second instance
// would keep its own cache and miss POST /_cw/revalidate (DECISIONS D12, D15).
const APP_DIR = process.env.APP_DIR || '/var/www/clearwood-storefront';

module.exports = {
  apps: [
    {
      name: 'clearwood-storefront',
      cwd: `${APP_DIR}/current/.next/standalone`,
      script: 'server.js',
      // Node 24 from deploy/scripts/use-node.sh; the system Node may be older (the API's).
      interpreter: process.env.NODE_BIN || 'node',
      // Secrets and origins; PORT and HOSTNAME below win because --env-file never overrides.
      node_args: `--env-file=${APP_DIR}/shared/.env.production`,
      exec_mode: 'fork',
      instances: 1,
      env: {
        NODE_ENV: 'production',
        PORT: process.env.APP_PORT || '7190',
        // Not 127.0.0.1: Next compares its rewrite targets (src/proxy.ts) with this name, and any
        // other value turns them into proxied external URLs (500 with ECONNRESET/EPROTO).
        HOSTNAME: 'localhost',
      },
      max_memory_restart: '768M',
      kill_timeout: 10000,
      listen_timeout: 20000,
      exp_backoff_restart_delay: 200,
      max_restarts: 10,
      time: true,
      merge_logs: true,
      out_file: `${APP_DIR}/shared/logs/storefront.out.log`,
      error_file: `${APP_DIR}/shared/logs/storefront.error.log`,
    },
  ],
};
