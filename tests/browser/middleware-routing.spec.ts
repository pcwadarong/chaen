import { expect, test } from '@playwright/test';

test.describe('미들웨어 주소 이동', () => {
  test.use({ locale: 'en-US' });

  for (const [from, to] of [
    ['/', '/ko'],
    ['/gallery', '/ko/gallery'],
    ['/en/admin', '/admin'],
  ] as const) {
    test(`저장된 언어가 없을 때, ${from} 요청은 브라우저 언어와 상관없이 ${to}로 이동해야 한다`, async ({
      baseURL,
      request,
    }) => {
      const response = await request.get(from, { maxRedirects: 0 });
      const location = new URL(response.headers().location ?? '', baseURL);

      expect(response.status()).toBe(307);
      expect(location.pathname).toBe(to);
    });
  }

  test('저장된 언어가 있을 때, 언어 없는 주소는 그 언어의 주소로 이동해야 한다', async ({
    baseURL,
    request,
  }) => {
    const response = await request.get('/gallery', {
      headers: { cookie: 'NEXT_LOCALE=ja' },
      maxRedirects: 0,
    });

    expect(new URL(response.headers().location ?? '', baseURL).pathname).toBe('/ja/gallery');
  });

  for (const path of [
    '/decoders/basis/basis_transcoder.wasm',
    '/fonts/sans-latin.v1.woff2',
    '/fonts/sans-jp.v1.css',
    '/models/bass.v4.glb',
    '/music/music.mp3',
    '/naverc1b41244e7f23f899003879fca54869b.html',
    '/robots.txt',
    '/sitemap.xml',
    '/textures/room_ORM.v3.ktx2',
  ]) {
    test(`파일 ${path} 요청은 언어 주소로 옮겨지지 않고 바로 응답해야 한다`, async ({
      request,
    }) => {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status()).toBe(200);
    });
  }

  test('페이지 응답은 hreflang을 헤더로 알리지 않아야 한다', async ({ request }) => {
    const response = await request.get('/ko/resume');

    expect(response.headers().link ?? '').not.toContain('hreflang');
  });
});
