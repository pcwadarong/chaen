'use client';

import React, {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { AuthState } from '@/shared/lib/auth/get-server-auth-state';
import { isAdminSupabaseUser } from '@/shared/lib/auth/is-admin-supabase-user';
import { isAuthSessionMissingError } from '@/shared/lib/auth/is-auth-session-missing-error';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';
import { hasSupabaseEnv } from '@/shared/lib/supabase/config';
import { hasSupabaseSessionCookie } from '@/shared/lib/supabase/has-session-cookie';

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
  adminUserId?: string | null;
  children: ReactNode;
};

/**
 * 브라우저 세션을 구독해 전역 인증 상태를 제공하는 프로바이더입니다.
 * 로그인 쿠키가 없는 방문자는 Supabase 코드를 받지 않고 비로그인으로 확정합니다.
 */
export const AuthProvider = ({ adminUserId = null, children }: AuthProviderProps) => {
  const [authState, setAuthState] = useState<AuthContextValue>(EMPTY_AUTH_STATE);
  const adminIdentity = useMemo(
    () => ({
      adminUserId,
    }),
    [adminUserId],
  );

  useEffect(() => {
    if (!hasSupabaseEnv()) {
      setAuthState({
        ...EMPTY_AUTH_STATE,
        isReady: true,
      });
      return;
    }

    let isMounted = true;
    let isStarted = false;
    let unsubscribe = () => {};

    const startSession = async () => {
      isStarted = true;

      const { createBrowserSupabaseClient } = await import('@/shared/lib/supabase/client');
      if (!isMounted) return;

      const supabase = createBrowserSupabaseClient();

      const syncAuthState = async () => {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        const isMissingSession = isAuthSessionMissingError(error?.message);

        if (error && !isMissingSession) {
          console.error('[auth] syncAuthState failed', {
            adminIdentity,
            errorCode: 'code' in error ? error.code : null,
            errorMessage: error.message,
            errorName: error.name,
            errorStatus: 'status' in error ? error.status : null,
          });
        }

        if (!isMounted) {
          return;
        }

        if (error) {
          setAuthState({
            ...EMPTY_AUTH_STATE,
            isReady: true,
          });
          return;
        }

        setAuthState({
          isAdmin: isAdminSupabaseUser(user, adminIdentity),
          isAuthenticated: Boolean(user),
          isReady: true,
          userEmail: user?.email ?? null,
          userId: user?.id ?? null,
        });
      };

      void syncAuthState();

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const user = session?.user ?? null;

        setAuthState({
          isAdmin: isAdminSupabaseUser(user, adminIdentity),
          isAuthenticated: Boolean(user),
          isReady: true,
          userEmail: user?.email ?? null,
          userId: user?.id ?? null,
        });
      });

      unsubscribe = () => subscription.unsubscribe();
    };

    /** 다른 탭에서 로그인하고 돌아온 경우도 잡도록, 시작 전이면 쿠키를 다시 확인합니다. */
    const startIfSignedIn = () => {
      if (isStarted || !hasSupabaseSessionCookie()) return;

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
      unsubscribe();
    };
  }, [adminIdentity]);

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
