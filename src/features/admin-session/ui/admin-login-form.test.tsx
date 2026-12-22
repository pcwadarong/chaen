import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { AdminLoginForm } from '@/features/admin-session/ui/admin-login-form';
import { authClient } from '@/shared/lib/auth/auth-client';

import '@testing-library/jest-dom/vitest';

vi.mock('@/shared/lib/auth/auth-client', () => ({
  authClient: {
    signIn: { email: vi.fn() },
    twoFactor: { enable: vi.fn(), verifyBackupCode: vi.fn(), verifyTotp: vi.fn() },
  },
}));

const ok = (data: unknown) => ({ data, error: null }) as never;
const fail = (status: number) => ({ data: null, error: { status } }) as never;

const submitPassword = () => {
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'secret-password' } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
};

const submitCode = async (label: string, code: string) => {
  fireEvent.change(await screen.findByLabelText(label), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: '확인' }));
};

describe('AdminLoginForm', () => {
  const assign = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, assign });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('OTP를 등록한 계정이면, 비밀번호 다음에 OTP 코드를 받아 관리자 화면을 열어야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(ok({ twoFactorRedirect: true }));
    vi.mocked(authClient.twoFactor.verifyTotp).mockResolvedValue(ok({}));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();
    await submitCode('OTP 코드', '123456');

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin'));
    expect(authClient.signIn.email).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'secret-password',
    });
    expect(authClient.twoFactor.verifyTotp).toHaveBeenCalledWith({ code: '123456' });
    expect(authClient.twoFactor.enable).not.toHaveBeenCalled();
  });

  it('OTP 앱을 잃어버렸으면, 예비 코드로 로그인할 수 있어야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(ok({ twoFactorRedirect: true }));
    vi.mocked(authClient.twoFactor.verifyBackupCode).mockResolvedValue(ok({}));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();
    fireEvent.click(await screen.findByRole('button', { name: '예비 코드로 로그인' }));
    await submitCode('예비 코드', 'abcde-12345');

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin'));
    expect(authClient.twoFactor.verifyBackupCode).toHaveBeenCalledWith({ code: 'abcde-12345' });
  });

  it('OTP 앱을 등록하지 않은 계정이면, 비밀값과 예비 코드를 보여 주고 첫 코드로 등록을 끝내야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(ok({ token: 't', user: {} }));
    vi.mocked(authClient.twoFactor.enable).mockResolvedValue(
      ok({
        backupCodes: ['code-1', 'code-2'],
        method: 'totp',
        totpURI: 'otpauth://totp/chaen:admin?secret=JBSWY3DPEHPK3PXP&issuer=chaen',
      }),
    );
    vi.mocked(authClient.twoFactor.verifyTotp).mockResolvedValue(ok({}));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '예비 코드' })).toHaveTextContent('code-1code-2');
    expect(authClient.twoFactor.enable).toHaveBeenCalledWith({ password: 'secret-password' });

    await submitCode('OTP 코드', '654321');
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin'));
  });

  it('비밀번호가 틀리면, 어느 칸이 틀렸는지 말하지 않는 에러를 보여줘야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(fail(401));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호를 다시 확인해주세요.',
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('시도가 너무 많아 막혔으면, 기다릴 시간을 알려줘야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(fail(429));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();

    expect(await screen.findByRole('alert')).toHaveTextContent('10분 뒤');
  });

  it('OTP 코드가 틀리면, 화면을 옮기지 않고 다시 입력하게 해야 한다', async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue(ok({ twoFactorRedirect: true }));
    vi.mocked(authClient.twoFactor.verifyTotp).mockResolvedValue(fail(401));
    render(<AdminLoginForm successRedirectPath="/admin" />);

    submitPassword();
    await submitCode('OTP 코드', '000000');

    expect(await screen.findByRole('alert')).toHaveTextContent('코드가 맞지 않습니다');
    expect(assign).not.toHaveBeenCalled();
  });
});
