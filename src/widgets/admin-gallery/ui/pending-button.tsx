'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { AdminGalleryPending } from '@/features/manage-gallery/model/use-admin-gallery';
import { Button } from '@/shared/ui/button/button';

type PendingButtonProps = Omit<React.ComponentProps<typeof Button>, 'asChild' | 'leadingVisual'> & {
  actionKey: string;
  pending: AdminGalleryPending;
  pendingLabel?: string;
};

/**
 * 누른 버튼에만 진행 표시를 하고, 그동안 다른 저장 버튼을 막습니다.
 */
export const PendingButton = ({
  actionKey,
  children,
  disabled,
  pending,
  pendingLabel = '저장 중',
  ...props
}: PendingButtonProps) => {
  const isRunning = pending?.key === actionKey;

  return (
    <Button
      {...props}
      aria-busy={isRunning || undefined}
      disabled={disabled || pending !== null}
      leadingVisual={isRunning ? <span aria-hidden="true" className={spinnerClass} /> : undefined}
    >
      {isRunning ? pendingLabel : children}
    </Button>
  );
};

const spinnerClass = css({
  width: '4',
  height: '4',
  borderWidth: '2px',
  borderStyle: 'solid',
  borderColor: 'current',
  borderTopColor: 'transparent',
  borderRadius: 'full',
  animation: 'spin',
});
