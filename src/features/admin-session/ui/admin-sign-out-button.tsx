'use client';

import React, { useActionState } from 'react';
import { css, cx } from 'styled-system/css';

import { signOutAdmin } from '@/features/admin-session/api/sign-out-admin';
import { initialSignOutAdminState } from '@/features/admin-session/api/sign-out-admin.state';
import { LogoutIcon } from '@/shared/ui/icons/app-icons';

type AdminSignOutButtonProps = {
  className?: string;
  redirectPath: string;
};

/**
 * 관리자 세션 종료 버튼입니다.
 */
export const AdminSignOutButton = ({ className, redirectPath }: AdminSignOutButtonProps) => {
  const [state, formAction, isPending] = useActionState(signOutAdmin, initialSignOutAdminState);

  return (
    <form action={formAction}>
      <input name="redirectPath" type="hidden" value={redirectPath} />
      <button className={cx(className, signOutButtonClass)} disabled={isPending} type="submit">
        <LogoutIcon aria-hidden color="current" size="lg" />
        {isPending ? '로그아웃 중' : '로그아웃'}
      </button>
      {state.errorMessage ? (
        <p aria-live="polite" className={messageClass} role="alert">
          {state.errorMessage}
        </p>
      ) : null}
    </form>
  );
};

const messageClass = css({
  color: 'error',
  fontSize: 'sm',
});

const signOutButtonClass = css({
  _disabled: { opacity: '0.5', cursor: 'not-allowed' },
  '@media (hover: hover)': { '&&:hover': { color: 'error' } },
});
