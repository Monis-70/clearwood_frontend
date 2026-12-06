import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { getAnnouncement } from './content';

vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));

const API = 'http://127.0.0.1:7999/api/v1';

describe('getAnnouncement (BC-8)', () => {
  it('names the device in the query, so the answer no longer varies on the User-Agent', async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.get(`${API}/content/announcement`, ({ request }) => {
        seen.push(new URL(request.url).searchParams.get('device'));
        return HttpResponse.json({
          success: true,
          data: {
            id: 'a1',
            message: 'Fixture announcement',
            linkUrl: null,
            linkLabel: null,
            backgroundHex: null,
            textHex: null,
            isDismissible: false,
          },
          meta: null,
        });
      }),
    );
    expect((await getAnnouncement('mobile'))?.message).toBe('Fixture announcement');
    await getAnnouncement('desktop');
    expect(seen).toEqual(['MOBILE', 'DESKTOP']);
  });
});
