import { AsyncLocalStorage } from 'node:async_hooks';

import {
  type CookieOptions,
  serializeCookie,
  toCookieOptions,
} from '@/shared/lib/http/serialize-cookie';

import 'server-only';

type RequestScope = { request: Request; setCookies: string[] };

const currentRequest = new AsyncLocalStorage<RequestScope>();

/**
 * 요청 하나를 처리하는 동안 `headers()`, `cookies()`가 그 요청을 읽게 합니다. workers/app.ts가 감쌉니다.
 * 서버 코드가 `cookies().set()`으로 심은 쿠키는 응답에 `Set-Cookie`로 붙입니다.
 */
export const runWithRequest = async (
  request: Request,
  run: () => Promise<Response>,
): Promise<Response> => {
  const scope: RequestScope = { request, setCookies: [] };
  const response = await currentRequest.run(scope, run);
  if (scope.setCookies.length === 0) return response;

  const withCookies = new Response(response.body, response);
  scope.setCookies.forEach(cookie => withCookies.headers.append('Set-Cookie', cookie));

  return withCookies;
};

const readScope = () => {
  const scope = currentRequest.getStore();
  if (!scope) throw new Error('요청을 처리하는 동안에만 headers()와 cookies()를 부를 수 있습니다.');

  return scope;
};

const readRequest = () => readScope().request;

/** 지금 요청의 헤더입니다. 읽기만 합니다. */
export const headers = async (): Promise<Headers> => readRequest().headers;

/** 지금 요청의 쿠키를 읽고, `set`으로 응답에 쿠키를 심습니다(갤러리 입장권). */
export const cookies = async () => {
  const entries = (readRequest().headers.get('cookie') ?? '')
    .split(/;\s*/)
    .filter(Boolean)
    .map(pair => {
      const [name = '', value = ''] = pair.split(/=(.*)/s, 2);
      return { name, value: decodeURIComponent(value) };
    });

  return {
    get: (name: string) => entries.find(entry => entry.name === name),
    getAll: () => entries,
    set: (
      nameOrCookie: CookieOptions | string,
      value?: string,
      options?: Omit<CookieOptions, 'name' | 'value'>,
    ) => {
      readScope().setCookies.push(serializeCookie(toCookieOptions(nameOrCookie, value, options)));
    },
  };
};
