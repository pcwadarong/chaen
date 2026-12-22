'use client';

import React, { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import { hasSignedInMarker } from '@/shared/lib/auth/auth-cookie';
import type { AuthState } from '@/shared/lib/auth/get-server-auth-state';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';

type AuthContextValue = AuthState & {
  isReady: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY_AUTH_STATE: AuthContextValue = {
  isAdmin: false,
  isAuthenticated: false,
  isReady: false,
  userEmail: null,
  userId: null,
};

type AuthProviderProps = {
  children: ReactNode;
};

/**
 * 로그인 상태를 전역으로 제공하는 프로바이더입니다.
 * 로그인 표시 쿠키가 없는 방문자는 로그인 코드를 받지 않고, 서버에도 묻지 않고 비로그인으로 확정합니다.
 */
export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [authState, setAuthState] = useState<AuthContextValue>(EMPTY_AUTH_STATE);

  useEffect(() => {
    let isMounted = true;
    let isStarted = false;

    const startSession = async () => {
      isStarted = true;

      const { authClient } = await import('@/shared/lib/auth/auth-client');
      const { data, error } = await authClient.getSession();
      if (!isMounted) return;

      if (error) console.error('[auth] 세션을 읽지 못했습니다.', { status: error.status });

      const user = data?.user ?? null;
      setAuthState({
        isAdmin: user?.twoFactorEnabled === true,
        isAuthenticated: Boolean(user),
        isReady: true,
        userEmail: user?.email ?? null,
        userId: user?.id ?? null,
      });
    };

    /** 다른 탭에서 로그인하고 돌아온 경우도 잡도록, 시작 전이면 쿠키를 다시 확인합니다. */
    const startIfSignedIn = () => {
      if (isStarted || !hasSignedInMarker()) return;

      startSession().catch(error => {
        console.error('[auth] startSession failed', { error });
        isStarted = false;
        if (isMounted) setAuthState({ ...EMPTY_AUTH_STATE, isReady: true });
      });
    };

    startIfSignedIn();
    if (!isStarted) setAuthState({ ...EMPTY_AUTH_STATE, isReady: true });
    document.addEventListener('visibilitychange', startIfSignedIn);

    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', startIfSignedIn);
    };
  }, []);

  return <AuthContext.Provider value={authState}>{children}</AuthContext.Provider>;
};

/**
 * 전역 인증 상태를 읽는 훅입니다.
 * 로그인 상태가 먼저 확인되어도, 이어받는 동안은 서버가 그린 비로그인 상태를 돌려줍니다.
 */
export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  const isHydrated = useIsHydrated();
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return isHydrated ? context : EMPTY_AUTH_STATE;
};
