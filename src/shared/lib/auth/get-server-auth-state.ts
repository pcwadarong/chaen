import { getAuth } from '@/shared/lib/auth/auth';
import { hasAuthSessionCookie } from '@/shared/lib/auth/auth-cookie';
import { headers } from '@/shared/lib/http/request-context';

import 'server-only';

export type AuthState = {
  isAdmin: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  userId: string | null;
};

const EMPTY_AUTH_STATE: AuthState = {
  isAdmin: false,
  isAuthenticated: false,
  userEmail: null,
  userId: null,
};

/**
 * 현재 요청의 로그인 상태를 읽습니다.
 *
 * 관리자는 OTP 앱 등록까지 마친 계정만입니다. 비밀번호만 맞힌 상태로는 OTP 등록 화면 말고는
 * 쓸 수 없게 해서, 비밀번호가 새도 관리자 기능이 열리지 않습니다. 회원가입을 막아 계정은 관리자 하나뿐입니다.
 *
 * @returns 로그인 상태. 세션 쿠키가 없으면 DB를 묻지 않고 비로그인입니다
 */
export const getServerAuthState = async (): Promise<AuthState> => {
  const requestHeaders = await headers();
  if (!hasAuthSessionCookie(requestHeaders.get('cookie') ?? '')) return EMPTY_AUTH_STATE;

  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return EMPTY_AUTH_STATE;

  return {
    isAdmin: session.user.twoFactorEnabled === true,
    isAuthenticated: true,
    userEmail: session.user.email,
    userId: session.user.id,
  };
};
