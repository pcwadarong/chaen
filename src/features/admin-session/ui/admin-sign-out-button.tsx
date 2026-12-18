'use client';

import React, { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { authClient } from '@/shared/lib/auth/auth-client';
import { LogoutIcon } from '@/shared/ui/icons/app-icons';

type AdminSignOutButtonProps = {
  className?: string;
  redirectPath: string;
};

/**
 * 관리자 세션 종료 버튼입니다. 끝나면 화면을 새로 열어 서버가 비로그인 화면을 그리게 합니다.
 */
export const AdminSignOutButton = ({ className, redirectPath }: AdminSignOutButtonProps) => {
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const signOut = async () => {
    setIsPending(true);
    setErrorMessage(null);
    const { error } = await authClient.signOut().catch(() => ({ error: { status: 0 } }));
    if (error) {
      setErrorMessage('로그아웃하지 못했습니다. 다시 시도해주세요.');
      setIsPending(false);
      return;
    }
    window.location.assign(redirectPath);
  };

  return (
    <div>
      <button
        className={cx(className, signOutButtonClass)}
        disabled={isPending}
        onClick={() => void signOut()}
        type="button"
      >
        <LogoutIcon aria-hidden color="current" size="lg" />
        {isPending ? '로그아웃 중' : '로그아웃'}
      </button>
      {errorMessage ? (
        <p aria-live="polite" className={messageClass} role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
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
