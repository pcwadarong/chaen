// @vitest-environment node
import { loader } from './robots';

describe('robots.txt', () => {
  it('검색엔진이 규칙을 읽으면, 언어가 붙은 관리자 주소까지 막고 sitemap 주소를 알려야 한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://chaen.dev');

    const lines = (await loader().text()).split('\n');

    expect(lines.slice(0, 2)).toEqual(['User-Agent: *', 'Allow: /']);
    expect(lines).toEqual(
      expect.arrayContaining([
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /ko/admin',
        'Disallow: /ko/admin/login',
        'Disallow: /en/admin',
        'Disallow: /ja/admin',
        'Disallow: /fr/admin',
        'Sitemap: https://chaen.dev/sitemap.xml',
      ]),
    );
  });
});
