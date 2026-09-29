import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { NAVIGATION_MENU_KEYS } from '@shared/enums';

import manifest from '../../../../contracts/manifest.json';

import { apiCallLog } from '@/lib/api/call-log';
import { systemRoutes } from '@/lib/api/endpoints';
import { describeError } from '@/lib/api/errors';
import { sendFromServer, serverGet, serverGetOrNull } from '@/lib/api/server';
import { config } from '@/lib/config';
import { getSettings } from '@/lib/data/settings';
import { deviceFromUserAgent } from '@/lib/device';

export const metadata: Metadata = { title: 'Status', robots: { index: false, follow: false } };

interface VersionDto {
  name: string;
  version: string;
  env: string;
  drivers: Record<string, string>;
}

interface MenuSummary {
  key: string;
  items: number | null;
}

/** `/_cw/status`: development and preview builds only (the proxy 404s it elsewhere). */
export default function StatusPage() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif', lineHeight: 1.5 }}>
      <h1>Storefront status</h1>
      <Suspense fallback={<p>Checking…</p>}>
        <Status />
      </Suspense>
    </main>
  );
}

async function readiness(): Promise<string> {
  try {
    const started = performance.now();
    await sendFromServer(systemRoutes.ready);
    return `ready (${Math.round(performance.now() - started)} ms)`;
  } catch (error) {
    const described = describeError(error);
    return `unreachable: ${described.title} (reference ${described.reference ?? 'none'})`;
  }
}

async function menus(): Promise<MenuSummary[]> {
  return Promise.all(
    NAVIGATION_MENU_KEYS.map(async (key) => {
      const menu = await serverGetOrNull<{ items: unknown[] }>(systemRoutes.navigation, {
        params: { key },
      });
      return { key, items: menu ? menu.items.length : null };
    }),
  );
}

async function Status() {
  await connection();
  if (!config.previewTools) notFound();
  const device = deviceFromUserAgent((await headers()).get('user-agent'));
  const [ready, version, settings, menuList] = await Promise.all([
    readiness(),
    serverGet<VersionDto>(systemRoutes.version).then(
      (result) => result.data,
      () => null,
    ),
    getSettings().catch(() => null),
    menus().catch(() => []),
  ]);
  const log = apiCallLog();

  return (
    <>
      <h2>API</h2>
      <dl>
        <dt>Origin</dt>
        <dd>{config.apiOrigin}</dd>
        <dt>Reachability</dt>
        <dd>{ready}</dd>
        <dt>/version</dt>
        <dd>
          {version
            ? `${version.name} ${version.version} (${version.env}) — ${Object.entries(
                version.drivers,
              )
                .map(([name, driver]) => `${name}: ${driver}`)
                .join(', ')}`
            : 'unavailable'}
        </dd>
        <dt>Pinned contract</dt>
        <dd>
          {manifest.backend.shortCommit} on {manifest.backend.branch}
          {manifest.backend.merged ? '' : ' (not merged)'}
        </dd>
        <dt>Settings</dt>
        <dd>{settings ? `${settings.keyCount} keys` : 'unavailable'}</dd>
        <dt>Menus</dt>
        <dd>
          {menuList
            .map((menu) => `${menu.key}: ${menu.items === null ? 'none' : `${menu.items} items`}`)
            .join(' · ')}
        </dd>
      </dl>

      <h2>Rendering</h2>
      <dl>
        <dt>Cache mode</dt>
        <dd>
          Cache Components: <code>&apos;use cache&apos;</code> per endpoint with its TTL and tags
          (RULES §8), in-memory handler, <code>POST /_cw/revalidate</code> expires tags
        </dd>
        <dt>Device class (this request)</dt>
        <dd>{device}</dd>
      </dl>

      <h2>Recent renders ({log.renders.length})</h2>
      <p>Distinct API reads each server render asked for. Prerendered pages never appear here.</p>
      <ol>
        {log.renders.slice(0, 15).map((render) => (
          <li key={render.id}>
            {render.at} — {render.reads.length} reads
            <ul>
              {render.reads.map((read) => (
                <li key={read}>
                  <code>{read}</code>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <h2>API calls that left the server ({log.total} since start)</h2>
      <table>
        <thead>
          <tr>
            <th>At</th>
            <th>Request</th>
            <th>Status</th>
            <th>ms</th>
            <th>Attempt</th>
          </tr>
        </thead>
        <tbody>
          {log.recent.slice(0, 40).map((call, index) => (
            <tr key={`${call.at}-${index}`}>
              <td>{call.at}</td>
              <td>
                <code>
                  {call.method} {call.path}
                </code>
              </td>
              <td>{call.status}</td>
              <td>{call.ms}</td>
              <td>{call.attempt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
