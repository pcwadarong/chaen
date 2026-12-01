'use client';

import React, { useActionState } from 'react';
import { css } from 'styled-system/css';

import { signInAdmin } from '@/features/admin-session/api/sign-in-admin';
import { initialSignInAdminState } from '@/features/admin-session/api/sign-in-admin.state';
import { ActionButton } from '@/shared/ui/action-button/action-button';
import { LockOpenIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';

type AdminLoginFormProps = {
  successRedirectPath: string;
};

/**
 * 관리자 이메일/비밀번호 로그인을 처리하는 클라이언트 폼입니다.
 */
export const AdminLoginForm = ({ successRedirectPath }: AdminLoginFormProps) => {
  const [state, formAction, isPending] = useActionState(signInAdmin, initialSignInAdminState);

  return (
    <main className={pageClass}>
      <form action={formAction} aria-busy={isPending} className={formClass}>
        <h1 className={titleClass}>관리자 로그인</h1>
        <input name="redirectPath" type="hidden" value={successRedirectPath} />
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

        {state.errorMessage ? (
          <p aria-live="polite" className={errorClass} role="alert">
            {state.errorMessage}
          </p>
        ) : null}

        <ActionButton
          className={submitClass}
          disabled={isPending}
          icon={<LockOpenIcon aria-hidden color="current" />}
          tone="primary"
          type="submit"
        >
          {isPending ? '로그인 중' : '로그인'}
        </ActionButton>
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

const submitClass = css({ width: 'full', '&&': { minHeight: '11' } });

const errorClass = css({
  m: '0',
  color: 'error',
  fontSize: 'sm',
});
