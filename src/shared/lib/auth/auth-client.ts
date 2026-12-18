import { twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import { AUTH_BASE_PATH } from '@/shared/lib/auth/auth-cookie';

/**
 * 브라우저에서 로그인, OTP, 로그아웃을 부르는 Better Auth 클라이언트입니다.
 * 세션 쿠키는 서버가 응답으로 심으므로 이 객체는 주소만 압니다.
 */
export const authClient = createAuthClient({
  basePath: AUTH_BASE_PATH,
  plugins: [twoFactorClient()],
});
