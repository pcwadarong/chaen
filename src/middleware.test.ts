// @vitest-environment node

import { existsSync } from 'node:fs';
import path from 'node:path';

import { unstable_doesMiddlewareMatch as doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest, NextResponse } from 'next/server';

import { config, middleware } from '@/middleware';

const { createMiddlewareMock, handleI18nRoutingMock, updateSessionMock } = vi.hoisted(() => {
  const handleI18nRouting = vi.fn();

  return {
    createMiddlewareMock: vi.fn(() => handleI18nRouting),
    handleI18nRoutingMock: handleI18nRouting,
    updateSessionMock: vi.fn(),
  };
});

vi.mock('next-intl/middleware', () => ({ default: createMiddlewareMock }));

vi.mock('@/shared/lib/supabase/middleware', () => ({ updateSession: updateSessionMock }));

const createRequest = (pathname: string) =>
  new NextRequest(`https://chaen.test${pathname}`, {
    headers: { 'accept-language': 'en-US', cookie: 'NEXT_LOCALE=ja' },
  });

describe('middleware 파일 위치', () => {
  it('앱이 src/app에 있을 때, Next.js가 찾을 수 있도록 미들웨어는 src에만 있어야 한다', () => {
    const root = process.cwd();

    expect(existsSync(path.join(root, 'src/app'))).toBe(true);
    expect(existsSync(path.join(root, 'src/middleware.ts'))).toBe(true);
    expect(existsSync(path.join(root, 'middleware.ts'))).toBe(false);
  });
});

describe('middleware', () => {
  const i18nResponse = NextResponse.next();
  const sessionResponse = NextResponse.next();

  beforeEach(() => {
    handleI18nRoutingMock.mockReturnValue(i18nResponse);
    updateSessionMock.mockResolvedValue(sessionResponse);
  });

  it('언어가 있는 주소를 요청하면, 받은 요청 그대로 언어 처리한 응답에 세션 갱신을 이어야 한다', async () => {
    const request = createRequest('/ko/guest');
    const result = await middleware(request);

    expect(handleI18nRoutingMock).toHaveBeenCalledWith(request);
    expect(updateSessionMock).toHaveBeenCalledWith(request, i18nResponse);
    expect(result).toBe(sessionResponse);
  });

  it.each(['/', '/gallery'])(
    '언어가 없는 %s를 요청하면, 브라우저 언어는 빼고 저장된 언어만으로 옮길 주소를 정해야 한다',
    async pathname => {
      const request = createRequest(pathname);
      await middleware(request);

      const [i18nRequest] = handleI18nRoutingMock.mock.calls[0] as [NextRequest];

      expect(i18nRequest.nextUrl.pathname).toBe(pathname);
      expect(i18nRequest.headers.has('accept-language')).toBe(false);
      expect(i18nRequest.cookies.get('NEXT_LOCALE')?.value).toBe('ja');
      expect(updateSessionMock).toHaveBeenCalledWith(request, i18nResponse);
    },
  );

  it('관리자 주소를 요청하면, 언어 처리 없이 세션만 갱신해야 한다', async () => {
    await middleware(createRequest('/admin/content'));

    expect(handleI18nRoutingMock).not.toHaveBeenCalled();
    expect(updateSessionMock).toHaveBeenCalledOnce();
  });

  it('언어가 붙은 관리자 주소를 요청하면, 검색어를 유지한 채 언어 없는 주소로 보내야 한다', async () => {
    const response = await middleware(createRequest('/en/admin/content?tab=draft'));

    expect(response.headers.get('location')).toBe('https://chaen.test/admin/content?tab=draft');
  });
});

describe('middleware matcher', () => {
  const matches = (pathname: string) =>
    doesMiddlewareMatch({ config, nextConfig: {}, url: pathname });

  it.each(['/', '/ko', '/gallery', '/en/admin', '/admin/login', '/ko/articles/react-19'])(
    '페이지 주소 %s는 미들웨어를 거쳐야 한다',
    pathname => {
      expect(matches(pathname)).toBe(true);
    },
  );

  it.each([
    '/api/og',
    '/_next/static/chunks/main.js',
    '/decoders/basis/basis_transcoder.wasm',
    '/favicon.ico',
    '/fonts/sans-jp.v1.css',
    '/fonts/sans-latin.v1.woff2',
    '/models/bass.v4.glb',
    '/music/music.mp3',
    '/naverc1b41244e7f23f899003879fca54869b.html',
    '/robots.txt',
    '/sitemap.xml',
    '/textures/room_ORM.v3.ktx2',
  ])('파일 주소 %s는 언어 주소로 옮겨지지 않도록 미들웨어를 거치지 않아야 한다', pathname => {
    expect(matches(pathname)).toBe(false);
  });
});
