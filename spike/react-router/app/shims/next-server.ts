import { waitUntil } from 'cloudflare:workers';

import { type CookieOptions, serializeCookie, toCookieOptions } from './serialize-cookie';

/**
 * Next의 `NextResponse`에서 이 앱이 쓰는 것만 둡니다. `cookies.set`은 갤러리 초대 링크가 입장권을 심을 때 씁니다.
 */
export class NextResponse extends Response {
  readonly cookies = {
    set: (
      nameOrCookie: CookieOptions | string,
      value?: string,
      options?: Omit<CookieOptions, 'name' | 'value'>,
    ) => {
      this.headers.append(
        'Set-Cookie',
        serializeCookie(toCookieOptions(nameOrCookie, value, options)),
      );
    },
  };
}

/**
 * 응답을 보낸 뒤에 할 일을 맡깁니다. Worker는 응답 뒤 끝나지 않은 일을 끊을 수 있어 waitUntil로 넘깁니다.
 * 갤러리 상태를 저장한 뒤 지난 상태 파일을 지우는 일이 여기로 옵니다.
 */
export const after = (task: (() => unknown) | Promise<unknown>) => {
  waitUntil(
    Promise.resolve()
      .then(() => (typeof task === 'function' ? task() : task))
      .catch(error => console.error('[after] 실패했습니다.', error)),
  );
};
