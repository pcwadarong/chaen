'use client';

import React, { type FormEvent, useState } from 'react';
import { css } from 'styled-system/css';

import { authClient } from '@/shared/lib/auth/auth-client';
import { ActionButton } from '@/shared/ui/action-button/action-button';
import { LockOpenIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';

type AdminLoginFormProps = {
  successRedirectPath: string;
};

/**
 * 로그인 단계입니다.
 * - `password`: 이메일과 비밀번호
 * - `code`: 등록한 OTP 앱의 6자리 코드(또는 예비 코드)
 * - `enroll`: OTP 앱을 아직 등록하지 않은 계정. 비밀값을 보여 주고 첫 코드로 등록을 끝냅니다
 */
type Step =
  | { kind: 'password' }
  | { kind: 'code'; useBackupCode: boolean }
  | { backupCodes: string[]; kind: 'enroll'; secret: string; totpUri: string };

type AuthError = { status?: number } | null | undefined;

/** Better Auth 오류를 화면 문구로 바꿉니다. 어느 칸이 틀렸는지는 알려 주지 않습니다. */
const toErrorMessage = (error: AuthError, fallback: string) => {
  if (error?.status === 429) return '시도가 너무 많습니다. 10분 뒤 다시 시도해주세요.';
  if (error?.status === 401 || error?.status === 400) return fallback;

  return '로그인 처리 중 문제가 발생했습니다.';
};

/** otpauth 주소에서 앱에 직접 입력할 비밀값을 꺼냅니다. */
const readSecret = (totpUri: string) => new URL(totpUri).searchParams.get('secret') ?? '';

/**
 * 관리자 로그인 폼입니다. 비밀번호 다음에 OTP 앱 코드를 받습니다.
 * OTP 앱을 등록하지 않은 계정은 이 자리에서 등록까지 끝내야 관리자 화면에 들어갈 수 있습니다.
 */
export const AdminLoginForm = ({ successRedirectPath }: AdminLoginFormProps) => {
  const [step, setStep] = useState<Step>({ kind: 'password' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  /** 세션 쿠키를 서버가 읽도록 화면을 새로 엽니다. */
  const finish = () => window.location.assign(successRedirectPath);

  const run = async (task: () => Promise<void>) => {
    setIsPending(true);
    setErrorMessage(null);
    try {
      await task();
    } catch {
      setErrorMessage('로그인 처리 중 문제가 발생했습니다.');
    } finally {
      setIsPending(false);
    }
  };

  const submitPassword = (form: FormData) =>
    run(async () => {
      const password = String(form.get('password') ?? '');
      const { data, error } = await authClient.signIn.email({
        email: String(form.get('email') ?? ''),
        password,
      });
      if (error) {
        setErrorMessage(toErrorMessage(error, '이메일 또는 비밀번호를 다시 확인해주세요.'));
        return;
      }
      if (data && 'twoFactorRedirect' in data && data.twoFactorRedirect) {
        setStep({ kind: 'code', useBackupCode: false });
        return;
      }

      const enabled = await authClient.twoFactor.enable({ password });
      // OTP 앱(totp)만 켜 두었으므로 다른 방식이 오면 등록을 이어갈 수 없습니다.
      if (enabled.error || enabled.data?.method !== 'totp') {
        setErrorMessage(toErrorMessage(enabled.error, 'OTP 앱 등록을 시작하지 못했습니다.'));
        return;
      }
      setStep({
        backupCodes: enabled.data.backupCodes,
        kind: 'enroll',
        secret: readSecret(enabled.data.totpURI),
        totpUri: enabled.data.totpURI,
      });
    });

  const submitCode = (form: FormData, useBackupCode: boolean) =>
    run(async () => {
      const code = String(form.get('code') ?? '').trim();
      const { error } = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code })
        : await authClient.twoFactor.verifyTotp({ code });
      if (error) {
        setErrorMessage(toErrorMessage(error, '코드가 맞지 않습니다. 다시 입력해주세요.'));
        return;
      }
      finish();
    });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (step.kind === 'password') void submitPassword(form);
    else void submitCode(form, step.kind === 'code' && step.useBackupCode);
  };

  return (
    <main className={pageClass}>
      <form aria-busy={isPending} className={formClass} onSubmit={handleSubmit}>
        <h1 className={titleClass}>관리자 로그인</h1>

        {step.kind === 'password' ? (
          <>
            <label className={fieldClass}>
              <span className={labelClass}>이메일</span>
              <Input
                autoComplete="email"
                disabled={isPending}
                name="email"
                placeholder="admin@example.com"
                required
                type="email"
              />
            </label>
            <label className={fieldClass}>
              <span className={labelClass}>비밀번호</span>
              <Input
                autoComplete="current-password"
                disabled={isPending}
                name="password"
                placeholder="비밀번호"
                required
                type="password"
              />
            </label>
          </>
        ) : null}

        {step.kind === 'enroll' ? (
          <div className={enrollClass}>
            <p className={noteClass}>
              OTP 앱에 아래 비밀값을 등록한 뒤, 앱에 뜨는 6자리 코드를 입력해주세요.
            </p>
            <a className={linkClass} href={step.totpUri}>
              이 기기의 OTP 앱으로 열기
            </a>
            <code className={secretClass}>{step.secret}</code>
            <p className={noteClass}>
              휴대폰을 잃어버렸을 때 쓰는 예비 코드입니다. 지금만 보이니 비밀번호 관리자에
              저장해주세요.
            </p>
            <ul aria-label="예비 코드" className={backupListClass}>
              {step.backupCodes.map(code => (
                <li key={code}>
                  <code>{code}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {step.kind !== 'password' ? (
          <label className={fieldClass}>
            <span className={labelClass}>
              {step.kind === 'code' && step.useBackupCode ? '예비 코드' : 'OTP 코드'}
            </span>
            <Input
              autoComplete="one-time-code"
              disabled={isPending}
              inputMode={step.kind === 'code' && step.useBackupCode ? 'text' : 'numeric'}
              key={step.kind === 'code' && step.useBackupCode ? 'backup' : 'totp'}
              name="code"
              required
            />
          </label>
        ) : null}

        {errorMessage ? (
          <p aria-live="polite" className={errorClass} role="alert">
            {errorMessage}
          </p>
        ) : null}

        <ActionButton
          className={submitClass}
          disabled={isPending}
          icon={<LockOpenIcon aria-hidden color="current" />}
          tone="primary"
          type="submit"
        >
          {isPending ? '확인 중' : step.kind === 'password' ? '로그인' : '확인'}
        </ActionButton>

        {step.kind === 'code' ? (
          <button
            className={switchClass}
            disabled={isPending}
            onClick={() => {
              setErrorMessage(null);
              setStep({ kind: 'code', useBackupCode: !step.useBackupCode });
            }}
            type="button"
          >
            {step.useBackupCode ? 'OTP 코드로 로그인' : '예비 코드로 로그인'}
          </button>
        ) : null}
      </form>
    </main>
  );
};

const pageClass = css({
  display: 'grid',
  alignContent: 'center',
  flex: '1',
  width: 'full',
  minHeight: '[70dvh]',
  px: '4',
  py: '8',
});

const formClass = css({
  width: '[min(100%, 24rem)]',
  display: 'grid',
  gap: '4',
  mx: 'auto',
});

const titleClass = css({
  mb: '2',
  mt: '0',
  fontSize: '2xl',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});

const fieldClass = css({
  display: 'grid',
  gap: '2',
});

const labelClass = css({
  fontSize: 'sm',
  fontWeight: 'medium',
});

const enrollClass = css({
  display: 'grid',
  gap: '3',
});

const noteClass = css({
  m: '0',
  color: 'muted',
  fontSize: 'sm',
});

const linkClass = css({
  color: 'primary',
  fontSize: 'sm',
  textDecoration: 'underline',
});

const secretClass = css({
  p: '3',
  borderRadius: 'md',
  backgroundColor: 'surfaceMuted',
  fontSize: 'sm',
  wordBreak: 'break-all',
});

const backupListClass = css({
  display: 'grid',
  gridTemplateColumns: '2',
  gap: '2',
  m: '0',
  p: '0',
  listStyle: 'none',
  fontSize: 'sm',
});

const submitClass = css({ width: 'full', '&&': { minHeight: '11' } });

const switchClass = css({
  justifySelf: 'center',
  color: 'muted',
  fontSize: 'sm',
  textDecoration: 'underline',
  _disabled: { opacity: '0.5', cursor: 'not-allowed' },
});

const errorClass = css({
  m: '0',
  color: 'error',
  fontSize: 'sm',
});
