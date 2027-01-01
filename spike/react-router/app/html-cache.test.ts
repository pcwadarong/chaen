// @vitest-environment node
import { readPublicCacheVersion } from '@/shared/lib/cache/public-cache-version';

import worker from '../workers/app';

vi.mock('@/shared/lib/cache/public-cache-version', () => ({
  readPublicCacheVersion: vi.fn(async () => 12),
}));

vi.mock(import('react-router'), async importOriginal => ({
  ...(await importOriginal()),
  createRequestHandler: () => async () => new Response('rendered'),
}));

/** 실제 Worker의 라우팅을 거쳐 익명 방문과 로그인 방문의 캐시 선택을 확인합니다. */
const visit = (path: string, cookie = '') =>
  worker.fetch(
    new Request(`https://chaen.work${path}`, { headers: { Cookie: cookie } }),
    {},
    {
      waitUntil: vi.fn(),
    },
  );

describe('공개 HTML 캐시', () => {
  const open = vi.fn(async () => ({ match: async () => new Response('cached') }));

  beforeEach(() => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal('__BUILD_ID__', 'current');
    vi.stubGlobal('caches', { open });
  });

  it.each(['/ko', '/en/', '/ja?reading=1', '/fr?at=plaza'])(
    '비로그인 방문자가 홈 %s에 들어오면 DB 조회 없이 이번 배포의 캐시를 써야 한다',
    async path => {
      const response = await visit(path);

      expect(response.headers.get('X-Spike-Cache')).toBe('HIT');
      expect(readPublicCacheVersion).not.toHaveBeenCalled();
      expect(open).toHaveBeenCalledWith('html-current-home');
    },
  );

  it.each(['/ko/articles', '/en/project', '/ko.data', '/sitemap.xml'])(
    '홈 이외의 요청 %s는 공개 데이터가 바뀌면 새 캐시를 써야 한다',
    async path => {
      await visit(path);

      expect(readPublicCacheVersion).toHaveBeenCalledOnce();
      expect(open).toHaveBeenCalledWith('html-current-12');
    },
  );

  it('로그인한 방문자의 홈은 공개 캐시를 읽거나 저장하지 않아야 한다', async () => {
    const response = await visit('/ko', '__Secure-chaen.session_token=existing');

    expect(response.headers.get('X-Spike-Cache')).toBe('BYPASS');
    expect(open).not.toHaveBeenCalled();
    expect(readPublicCacheVersion).not.toHaveBeenCalled();
  });
});
