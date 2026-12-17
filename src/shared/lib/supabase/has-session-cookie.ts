// 값이 길면 `.0`, `.1`로 나뉘어 저장됩니다. 로그인 전에도 생기는 `-code-verifier` 쿠키는 세지 않습니다.
const SESSION_COOKIE_PATTERN = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/;

/**
 * 브라우저에 Supabase 로그인 쿠키가 있는지 확인합니다.
 * Supabase 코드를 받기 전에 판단해야 해서 클라이언트를 만들지 않고 쿠키 이름만 봅니다.
 *
 * @param cookie - 확인할 쿠키 문자열입니다. 기본값은 현재 문서의 쿠키입니다.
 * @returns 로그인 쿠키가 있으면 `true`입니다. 만료 여부는 확인하지 않습니다.
 */
export const hasSupabaseSessionCookie = (cookie: string = document.cookie): boolean =>
  SESSION_COOKIE_PATTERN.test(cookie);
