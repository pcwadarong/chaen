// @vitest-environment node

import { getAuth } from '@/shared/lib/auth/auth';
import { getServerAuthState } from '@/shared/lib/auth/get-server-auth-state';
import { headers } from '@/shared/lib/http/request-context';

vi.mock('@/shared/lib/http/request-context', () => ({ headers: vi.fn() }));
vi.mock('@/shared/lib/auth/auth', () => ({ getAuth: vi.fn() }));

const getSession = vi.fn();

const withCookie = (cookie: string) =>
  vi.mocked(headers).mockResolvedValue(new Headers({ cookie }) as never);

describe('getServerAuthState', () => {
  beforeEach(() => {
    vi.mocked(getAuth).mockReturnValue({ api: { getSession } } as never);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('세션 쿠키가 없으면, 세션을 묻지 않고 비로그인을 돌려줘야 한다', async () => {
    withCookie('theme=dark');

    await expect(getServerAuthState()).resolves.toEqual({
      isAdmin: false,
      isAuthenticated: false,
      userEmail: null,
      userId: null,
    });
    expect(getSession).not.toHaveBeenCalled();
  });

  it('OTP 등록을 마친 계정의 세션이면, 관리자여야 한다', async () => {
    withCookie('chaen.session_token=abc');
    getSession.mockResolvedValue({
      user: { email: 'admin@example.com', id: 'admin-id', twoFactorEnabled: true },
    });

    await expect(getServerAuthState()).resolves.toEqual({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
  });

  it('OTP 등록 전인 계정의 세션이면, 로그인은 했어도 관리자가 아니어야 한다', async () => {
    withCookie('__Secure-chaen.session_token=abc');
    getSession.mockResolvedValue({
      user: { email: 'admin@example.com', id: 'admin-id', twoFactorEnabled: false },
    });

    await expect(getServerAuthState()).resolves.toMatchObject({
      isAdmin: false,
      isAuthenticated: true,
    });
  });

  it('쿠키는 있지만 세션이 만료됐으면, 비로그인을 돌려줘야 한다', async () => {
    withCookie('chaen.session_token=expired');
    getSession.mockResolvedValue(null);

    await expect(getServerAuthState()).resolves.toMatchObject({ isAuthenticated: false });
  });
});
