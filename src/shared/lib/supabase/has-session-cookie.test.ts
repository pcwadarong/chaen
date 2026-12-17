import { hasSupabaseSessionCookie } from '@/shared/lib/supabase/has-session-cookie';

describe('hasSupabaseSessionCookie', () => {
  it.each([
    ['하나로 저장된 로그인 쿠키', 'theme=dark; sb-project-auth-token=base64-abc'],
    [
      '나뉘어 저장된 로그인 쿠키',
      'sb-project-auth-token.0=base64-abc; sb-project-auth-token.1=def',
    ],
  ])('%s가 있을 때, true를 반환해야 한다', (_label, cookie) => {
    expect(hasSupabaseSessionCookie(cookie)).toBe(true);
  });

  it.each([
    ['쿠키가 없을', ''],
    ['다른 쿠키만 있을', 'theme=dark; NEXT_LOCALE=ko'],
    ['로그인을 마치기 전 쿠키만 있을', 'sb-project-auth-token-code-verifier=abc'],
  ])('%s 때, false를 반환해야 한다', (_label, cookie) => {
    expect(hasSupabaseSessionCookie(cookie)).toBe(false);
  });
});
