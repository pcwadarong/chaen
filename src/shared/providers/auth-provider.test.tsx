import { act, render, screen, waitFor } from '@testing-library/react';
import React, { Suspense, use } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { createBrowserSupabaseClient } from '@/shared/lib/supabase/client';
import { hasSupabaseEnv } from '@/shared/lib/supabase/config';
import { hasSupabaseSessionCookie } from '@/shared/lib/supabase/has-session-cookie';
import { AuthProvider, useAuth } from '@/shared/providers/auth-provider';

import '@testing-library/jest-dom/vitest';

vi.mock('@/shared/lib/supabase/client', () => ({
  createBrowserSupabaseClient: vi.fn(),
}));

vi.mock('@/shared/lib/supabase/config', () => ({
  hasSupabaseEnv: vi.fn(() => true),
}));

vi.mock('@/shared/lib/supabase/has-session-cookie', () => ({
  hasSupabaseSessionCookie: vi.fn(() => true),
}));

const AuthStateReader = () => {
  const authState = useAuth();

  return (
    <>
      <span data-testid="is-ready">{String(authState.isReady)}</span>
      <span data-testid="is-authenticated">{String(authState.isAuthenticated)}</span>
      <span data-testid="is-admin">{String(authState.isAdmin)}</span>
      <span data-testid="user-id">{authState.userId ?? ''}</span>
    </>
  );
};

type BrowserSupabaseClient = ReturnType<typeof createBrowserSupabaseClient>;
type MockUser = {
  email?: string | null;
  id: string;
} | null;
type MockSession = {
  user: MockUser;
} | null;
type MockGetUserResult = {
  data: {
    user: MockUser;
  };
  error: Error | null;
};
type AuthStateChangeHandler = (event: string, session: MockSession) => void;

/**
 * AuthProvider 테스트용 Supabase 브라우저 클라이언트 목을 생성합니다.
 */
const createSupabaseClientMock = (
  getUserResult: MockGetUserResult = {
    data: {
      user: null,
    },
    error: null,
  },
) => {
  const unsubscribe = vi.fn();
  let handler: AuthStateChangeHandler | null = null;

  const auth = {
    getUser: vi.fn().mockResolvedValue(getUserResult),
    onAuthStateChange: vi.fn((nextHandler: AuthStateChangeHandler) => {
      handler = nextHandler;

      return {
        data: {
          subscription: {
            unsubscribe,
          },
        },
      };
    }),
  };

  return {
    auth,
    client: {
      auth,
    } as unknown as BrowserSupabaseClient,
    emitAuthStateChange: (event: string, session: MockSession) => handler?.(event, session),
    unsubscribe,
  };
};

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.mocked(hasSupabaseEnv).mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('브라우저 세션 사용자로 인증 상태를 동기화한다', async () => {
    const { client, emitAuthStateChange } = createSupabaseClientMock({
      data: {
        user: {
          email: 'admin@example.com',
          id: 'admin-user-id',
        },
      },
      error: null,
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('true');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
      expect(screen.getByTestId('user-id')).toHaveTextContent('admin-user-id');
    });

    await act(async () => {
      emitAuthStateChange('SIGNED_OUT', null);
    });

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('');
    });
  });

  it('Supabase 환경변수가 없으면 브라우저 클라이언트를 만들지 않고 비로그인 상태로 초기화한다', () => {
    vi.mocked(hasSupabaseEnv).mockReturnValue(false);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    expect(createBrowserSupabaseClient).not.toHaveBeenCalled();
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
  });

  it('getUser가 실패하면 빈 인증 상태로 폴백한다', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = createSupabaseClientMock({
      data: {
        user: null,
      },
      error: new Error('auth failed'),
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('');
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[auth] syncAuthState failed',
      expect.objectContaining({
        adminIdentity: { adminUserId: 'admin-user-id' },
        errorMessage: 'auth failed',
        errorName: 'Error',
      }),
    );

    consoleErrorSpy.mockRestore();
  });

  it('세션 누락 에러는 비로그인 정상 상태로 처리하고 콘솔 에러를 남기지 않는다', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = createSupabaseClientMock({
      data: {
        user: null,
      },
      error: new Error('Auth session missing!'),
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('');
    });

    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('getUser가 null user를 반환하면 비로그인 상태로 남긴다', async () => {
    const { client } = createSupabaseClientMock();
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('');
    });
  });

  it('관리자가 아닌 사용자는 인증되어도 isAdmin이 false다', async () => {
    const { client } = createSupabaseClientMock({
      data: {
        user: {
          email: 'user@example.com',
          id: 'regular-user-id',
        },
      },
      error: null,
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-authenticated')).toHaveTextContent('true');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('regular-user-id');
    });
  });

  it('로그인 쿠키가 없을 때, 브라우저 클라이언트를 만들지 않고 비로그인으로 확정해야 한다', () => {
    vi.mocked(hasSupabaseSessionCookie).mockReturnValueOnce(false);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    expect(createBrowserSupabaseClient).not.toHaveBeenCalled();
    expect(screen.getByTestId('is-ready')).toHaveTextContent('true');
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
  });

  it('로그인 쿠키 없이 열어 둔 탭으로 로그인한 뒤 돌아왔을 때, 로그인 상태를 반영해야 한다', async () => {
    const { client } = createSupabaseClientMock({
      data: { user: { id: 'admin-user-id' } },
      error: null,
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);
    vi.mocked(hasSupabaseSessionCookie).mockReturnValueOnce(false);

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
    });
  });

  it('브라우저 클라이언트를 시작하지 못했을 때, 비로그인으로 확정해야 한다', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(createBrowserSupabaseClient).mockImplementationOnce(() => {
      throw new Error('start failed');
    });

    render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-ready')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');

    consoleErrorSpy.mockRestore();
  });

  it('unmount 시 auth state subscription을 정리한다', async () => {
    const { client, unsubscribe } = createSupabaseClientMock();
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    const { unmount } = render(
      <AuthProvider adminUserId="admin-user-id">
        <AuthStateReader />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(client.auth.onAuthStateChange).toHaveBeenCalledTimes(1);
    });
    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('로그인 상태가 먼저 확인된 뒤 늦게 이어받는 영역이 있을 때, 그 영역은 서버와 같은 화면으로 이어받은 다음 로그인 상태를 보여줘야 한다', async () => {
    const { client, emitAuthStateChange } = createSupabaseClientMock({
      data: { user: { id: 'admin-user-id' } },
      error: null,
    });
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client);

    let release = () => {};
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    /** 코드가 늦게 도착한 메뉴처럼, 풀어주기 전까지 이어받지 못합니다. */
    const LateMenu = ({ isServer = false }: { isServer?: boolean }) => {
      if (!isServer) use(gate);
      const { isAdmin } = useAuth();

      return (
        <ul>
          <li>홈</li>
          {isAdmin ? <li>관리자</li> : null}
        </ul>
      );
    };
    const renderTree = (isServer: boolean) => (
      <AuthProvider adminUserId="admin-user-id">
        <Suspense fallback={null}>
          <LateMenu isServer={isServer} />
        </Suspense>
      </AuthProvider>
    );

    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(renderTree(true));
    const serverMenu = container.querySelector('ul');
    const onRecoverableError = vi.fn();
    let root: Root | undefined;

    await act(async () => {
      root = hydrateRoot(container, renderTree(false), { onRecoverableError });
    });
    await act(async () => {
      emitAuthStateChange('INITIAL_SESSION', { user: { id: 'admin-user-id' } });
    });
    await act(async () => {
      release();
      await gate;
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    // 처음부터 다시 만들지 않고, 서버가 만든 요소를 그대로 이어받았는지 확인합니다.
    expect(container.querySelector('ul')).toBe(serverMenu);
    expect(container).toHaveTextContent('홈관리자');

    act(() => root?.unmount());
    container.remove();
  });
});
