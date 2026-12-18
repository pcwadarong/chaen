import { act, render, screen, waitFor } from '@testing-library/react';
import React, { Suspense, use } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { authClient } from '@/shared/lib/auth/auth-client';
import { hasSignedInMarker } from '@/shared/lib/auth/auth-cookie';
import { AuthProvider, useAuth } from '@/shared/providers/auth-provider';

import '@testing-library/jest-dom/vitest';

vi.mock('@/shared/lib/auth/auth-client', () => ({
  authClient: { getSession: vi.fn() },
}));

vi.mock('@/shared/lib/auth/auth-cookie', () => ({
  hasSignedInMarker: vi.fn(() => true),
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

type SessionUser = { email: string; id: string; twoFactorEnabled: boolean };

/** Better Auth 클라이언트가 돌려주는 세션 응답을 흉내 냅니다. */
const mockSession = (user: SessionUser | null, error: { status: number } | null = null) =>
  vi
    .mocked(authClient.getSession)
    .mockResolvedValue({ data: user ? { session: {}, user } : null, error } as never);

const ADMIN: SessionUser = { email: 'admin@example.com', id: 'admin-id', twoFactorEnabled: true };

const renderProvider = () =>
  render(
    <AuthProvider>
      <AuthStateReader />
    </AuthProvider>,
  );

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.mocked(hasSignedInMarker).mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('OTP 등록을 마친 계정으로 로그인했으면, 관리자로 표시해야 한다', async () => {
    mockSession(ADMIN);
    renderProvider();

    await waitFor(() => expect(screen.getByTestId('is-admin')).toHaveTextContent('true'));
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('user-id')).toHaveTextContent('admin-id');
  });

  it('OTP 등록 전인 계정이면, 로그인은 했어도 관리자가 아니어야 한다', async () => {
    mockSession({ ...ADMIN, twoFactorEnabled: false });
    renderProvider();

    await waitFor(() => expect(screen.getByTestId('is-authenticated')).toHaveTextContent('true'));
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
  });

  it('표시 쿠키는 있는데 세션이 없으면, 비로그인으로 확정해야 한다', async () => {
    mockSession(null);
    renderProvider();

    await waitFor(() => expect(screen.getByTestId('is-ready')).toHaveTextContent('true'));
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
  });

  it('세션 조회가 실패하면, 비로그인으로 확정하고 에러를 남겨야 한다', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockSession(null, { status: 500 });
    renderProvider();

    await waitFor(() => expect(screen.getByTestId('is-ready')).toHaveTextContent('true'));
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('로그인 표시 쿠키가 없으면, 세션을 묻지 않고 비로그인으로 확정해야 한다', () => {
    vi.mocked(hasSignedInMarker).mockReturnValue(false);
    renderProvider();

    expect(screen.getByTestId('is-ready')).toHaveTextContent('true');
    expect(authClient.getSession).not.toHaveBeenCalled();
  });

  it('표시 쿠키 없이 열어 둔 탭으로 로그인한 뒤 돌아왔을 때, 로그인 상태를 반영해야 한다', async () => {
    vi.mocked(hasSignedInMarker).mockReturnValue(false);
    mockSession(ADMIN);
    renderProvider();

    vi.mocked(hasSignedInMarker).mockReturnValue(true);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(screen.getByTestId('is-admin')).toHaveTextContent('true'));
  });

  it('세션 조회가 예외로 끝나면, 비로그인으로 확정해야 한다', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(authClient.getSession).mockRejectedValue(new Error('network'));
    renderProvider();

    await waitFor(() => expect(screen.getByTestId('is-ready')).toHaveTextContent('true'));
    expect(screen.getByTestId('is-authenticated')).toHaveTextContent('false');
    consoleError.mockRestore();
  });

  it('로그인 상태가 먼저 확인된 뒤 늦게 이어받는 영역이 있을 때, 그 영역은 서버와 같은 화면으로 이어받은 다음 로그인 상태를 보여줘야 한다', async () => {
    mockSession(ADMIN);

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
      <AuthProvider>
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
      await Promise.resolve();
    });
    await act(async () => {
      release();
      await gate;
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    // 처음부터 다시 만들지 않고, 서버가 만든 요소를 그대로 이어받았는지 확인합니다.
    expect(container.querySelector('ul')).toBe(serverMenu);
    await waitFor(() => expect(container).toHaveTextContent('홈관리자'));

    act(() => root?.unmount());
    container.remove();
  });
});
