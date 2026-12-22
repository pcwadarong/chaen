/** Next의 `cookies().set()`, `response.cookies.set()`이 받는 값 중 이 앱이 쓰는 것입니다. */
export type CookieOptions = {
  httpOnly?: boolean;
  maxAge?: number;
  name: string;
  path?: string;
  sameSite?: 'lax' | 'none' | 'strict';
  secure?: boolean;
  value: string;
};

/**
 * 쿠키 하나를 `Set-Cookie` 헤더 값으로 바꿉니다.
 *
 * @param cookie - 이름, 값, 속성
 * @returns `name=value; Path=/; ...`
 */
export const serializeCookie = ({
  httpOnly,
  maxAge,
  name,
  path,
  sameSite,
  secure,
  value,
}: CookieOptions): string =>
  [
    `${name}=${encodeURIComponent(value)}`,
    maxAge !== undefined && `Max-Age=${Math.floor(maxAge)}`,
    path && `Path=${path}`,
    httpOnly && 'HttpOnly',
    secure && 'Secure',
    sameSite && `SameSite=${sameSite[0].toUpperCase()}${sameSite.slice(1)}`,
  ]
    .filter(Boolean)
    .join('; ');

/**
 * `set(cookie)`과 `set(name, value, options)` 두 모양을 하나로 맞춥니다.
 */
export const toCookieOptions = (
  nameOrCookie: CookieOptions | string,
  value = '',
  options: Omit<CookieOptions, 'name' | 'value'> = {},
): CookieOptions =>
  typeof nameOrCookie === 'string' ? { ...options, name: nameOrCookie, value } : nameOrCookie;
