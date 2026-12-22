/** Better Auth 주소가 붙는 경로입니다. */
export const AUTH_BASE_PATH = '/api/auth';

/** Better Auth 쿠키 이름 앞에 붙는 말입니다. https에서는 앞에 `__Secure-`가 더 붙습니다. */
export const AUTH_COOKIE_PREFIX = 'chaen';

/**
 * 로그인했다는 표시만 담은 쿠키입니다. 세션 쿠키는 브라우저 코드가 읽을 수 없어서 따로 둡니다.
 * 값에 비밀이 없어 위조돼도 세션을 한 번 더 물어볼 뿐, 권한은 생기지 않습니다.
 */
export const SIGNED_IN_MARKER_COOKIE = 'chaen_signed_in';

const SESSION_COOKIE_PATTERN = new RegExp(
  `(?:^|;\\s*)(?:__Secure-)?${AUTH_COOKIE_PREFIX}\\.session_token=`,
);
const MARKER_COOKIE_PATTERN = new RegExp(`(?:^|;\\s*)${SIGNED_IN_MARKER_COOKIE}=1(?:;|$)`);

/**
 * 요청에 관리자 세션 쿠키가 있는지 이름만 봅니다. 저장해 둔 공개 화면을 건너뛸지 정할 때 씁니다.
 *
 * @param cookieHeader - 요청의 Cookie 헤더
 * @returns 세션 쿠키가 있으면 true. 만료 여부는 확인하지 않습니다
 */
export const hasAuthSessionCookie = (cookieHeader: string): boolean =>
  SESSION_COOKIE_PATTERN.test(cookieHeader);

/**
 * 브라우저에 로그인 표시 쿠키가 있는지 봅니다. 없으면 세션을 묻지 않고 비로그인으로 확정합니다.
 *
 * @param cookie - 확인할 쿠키 문자열. 기본값은 현재 문서의 쿠키
 * @returns 표시가 있으면 true
 */
export const hasSignedInMarker = (cookie: string = document.cookie): boolean =>
  MARKER_COOKIE_PATTERN.test(cookie);

/**
 * Better Auth 응답이 세션 쿠키를 새로 주거나 지우면, 로그인 표시 쿠키도 같이 맞춥니다.
 *
 * @param response - Better Auth가 만든 응답
 * @returns 표시 쿠키를 더한 응답. 세션 쿠키를 건드리지 않은 응답은 그대로
 */
export const syncSignedInMarker = (response: Response): Response => {
  const sessionCookie = response.headers
    .getSetCookie()
    .find(value => SESSION_COOKIE_PATTERN.test(value));
  if (!sessionCookie) return response;

  const isCleared = /(?:^|;\s*)(?:__Secure-)?[^=]+\.session_token=(?:;|$)|max-age=0/i.test(
    sessionCookie,
  );
  const secure = sessionCookie.includes('__Secure-') ? '; Secure' : '';
  const marker = isCleared
    ? `${SIGNED_IN_MARKER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
    : `${SIGNED_IN_MARKER_COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 7}; SameSite=Lax${secure}`;
  const result = new Response(response.body, response);
  result.headers.append('Set-Cookie', marker);

  return result;
};
