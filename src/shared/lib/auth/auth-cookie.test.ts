// @vitest-environment node

import {
  hasAuthSessionCookie,
  hasSignedInMarker,
  syncSignedInMarker,
} from '@/shared/lib/auth/auth-cookie';

const responseWith = (...cookies: string[]) => {
  const headers = new Headers();
  cookies.forEach(cookie => headers.append('Set-Cookie', cookie));

  return new Response('{}', { headers });
};

describe('auth-cookie', () => {
  it.each([
    ['chaen.session_token=abc', true],
    ['theme=dark; __Secure-chaen.session_token=abc', true],
    ['chaen.two_factor=abc', false],
    ['other.session_token=abc', false],
  ])('Cookie 헤더가 %s이면, 세션 쿠키 여부는 %s여야 한다', (cookie, expected) => {
    expect(hasAuthSessionCookie(cookie)).toBe(expected);
  });

  it.each([
    ['chaen_signed_in=1', true],
    ['a=b; chaen_signed_in=1; c=d', true],
    ['chaen_signed_in=', false],
    ['chaen_signed_in=10', false],
  ])('문서 쿠키가 %s이면, 로그인 표시 여부는 %s여야 한다', (cookie, expected) => {
    expect(hasSignedInMarker(cookie)).toBe(expected);
  });

  it('세션 쿠키를 새로 심으면, 로그인 표시 쿠키도 함께 심어야 한다', () => {
    const result = syncSignedInMarker(
      responseWith('__Secure-chaen.session_token=abc; Path=/; HttpOnly; Secure; SameSite=Lax'),
    );

    expect(result.headers.getSetCookie()).toContainEqual(
      expect.stringMatching(/^chaen_signed_in=1; .*Secure/),
    );
  });

  it('세션 쿠키를 지우면, 로그인 표시 쿠키도 지워야 한다', () => {
    const result = syncSignedInMarker(
      responseWith('chaen.session_token=; Max-Age=0; Path=/; HttpOnly'),
    );

    expect(result.headers.getSetCookie()).toContainEqual(
      expect.stringMatching(/^chaen_signed_in=; Path=\/; Max-Age=0/),
    );
  });

  it('세션 쿠키를 건드리지 않은 응답은, 그대로 돌려줘야 한다', () => {
    const response = responseWith('chaen.two_factor=abc; Path=/');

    expect(syncSignedInMarker(response)).toBe(response);
  });
});
