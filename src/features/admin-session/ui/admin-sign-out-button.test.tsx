import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { AdminSignOutButton } from '@/features/admin-session/ui/admin-sign-out-button';
import { authClient } from '@/shared/lib/auth/auth-client';

import '@testing-library/jest-dom/vitest';

vi.mock('@/shared/lib/auth/auth-client', () => ({
  authClient: { signOut: vi.fn() },
}));

describe('AdminSignOutButton', () => {
  const assign = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, assign });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('로그아웃에 성공하면, 정한 경로로 화면을 새로 열어야 한다', async () => {
    vi.mocked(authClient.signOut).mockResolvedValue({
      data: { success: true },
      error: null,
    } as never);
    render(<AdminSignOutButton redirectPath="/admin/login" />);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/login'));
  });

  it('로그아웃에 실패하면, 화면을 옮기지 않고 에러를 보여줘야 한다', async () => {
    vi.mocked(authClient.signOut).mockResolvedValue({
      data: null,
      error: { status: 500 },
    } as never);
    render(<AdminSignOutButton redirectPath="/admin/login" />);

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('로그아웃하지 못했습니다');
    expect(assign).not.toHaveBeenCalled();
  });
});
