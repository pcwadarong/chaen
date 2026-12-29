// @vitest-environment node
import { afterAll, afterEach, expect, it, vi } from 'vitest';

import { articles } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

import { routeArgs } from '../test/route-args';

import { loader } from './api-article-thumbnail';

const { database, sqlite } = createTestDatabase();
vi.mock('@/shared/lib/db/client', () => ({ getDb: () => database }));
afterAll(() => sqlite.close());
afterEach(async () => {
  vi.unstubAllGlobals();
  await database.delete(articles);
});

const cover = 'https://files.chaen.work/article/thumbnails/cover.webp';
const past = '2020-01-01T00:00:00.000Z';
/** 실제 공개 목록과 같은 시각, 공개 여부와 대표 이미지를 저장합니다. */
const read = async (url = cover, visibility: 'public' | 'private' = 'public', publishAt = past) => {
  await database.insert(articles).values({
    id: 'first',
    createdAt: past,
    updatedAt: past,
    slug: 'hello',
    thumbnailUrl: url,
    visibility,
    publishAt,
  });
  return loader(
    routeArgs(new Request('https://chaen.work/api/articles/first/thumbnail'), {
      params: { articleId: 'first' },
    }),
  );
};

const velog = 'https://velog.velcdn.com/images/user/post/cover.png';
it.each([
  [cover, cover],
  [velog, velog],
  ['https://www.google.com/search?q=' + encodeURIComponent(cover), cover],
])('발행한 글의 이미지 %s만 같은 출처로 전달해야 한다', async (url, expected) => {
  const load = vi
    .fn()
    .mockResolvedValue(new Response('photo', { headers: { 'Content-Type': 'image/webp' } }));
  vi.stubGlobal('fetch', load);
  const res = await read(url);
  expect(res.status).toBe(200);
  expect(await res.text()).toBe('photo');
  expect(load).toHaveBeenCalledWith(expected, expect.objectContaining({ redirect: 'manual' }));
});

it.each([
  [cover, 'private', past],
  ['https://www.google.com/search?q=https://example.com/cover.png', 'public', past],
  [cover, 'public', '2999-01-01T00:00:00.000Z'],
  ['https://files.chaen.work.example.com/article/thumbnails/a', 'public', past],
  ['https://files.chaen.work/resume/a', 'public', past],
] as const)(
  '비공개·예약 글이나 허용되지 않은 이미지라면 외부 요청 없이 404여야 한다 (%s, %s, %s)',
  async (url, visibility, date) => {
    const load = vi.fn();
    vi.stubGlobal('fetch', load);
    expect((await read(url, visibility, date)).status).toBe(404);
    expect(load).not.toHaveBeenCalled();
  },
);

it('이미지 대신 HTML이 오면 사이트의 문서로 전달하지 않아야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('<html>', { headers: { 'Content-Type': 'text/html' } })),
  );
  expect((await read()).status).toBe(404);
});

it('공개 저장소에서 다른 주소로 넘겨도 그 주소를 요청하거나 사용자에게 전달하면 안 된다', async () => {
  const load = vi.fn().mockResolvedValue(Response.redirect('https://example.com/elsewhere'));
  vi.stubGlobal('fetch', load);
  const response = await read();
  expect(response.status).toBe(404);
  expect(response.headers.has('location')).toBe(false);
  expect(load).toHaveBeenCalledTimes(1);
});
