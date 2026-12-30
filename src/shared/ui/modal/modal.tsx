'use client';

import React, { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from 'styled-system/css';

import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { XButton } from '@/shared/ui/x-button/x-button';

type ModalProps = {
  ariaDescribedBy?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  children: ReactNode;
  closeAriaLabel: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** 좁은 화면에서 카드 대신 화면 전체를 씁니다. 바탕이 어두워 닫기 버튼도 밝게 바뀝니다. */
  isFullScreenOnMobile?: boolean;
  isOpen: boolean;
  /** 3D 장면 위에 뜰 때입니다. 뒤의 장면이 보이도록 바탕을 옅게 깝니다. */
  isOverScene?: boolean;
  onClose: () => void;
};

/**
 * 공통 포털 모달입니다.
 * 어두운 배경, 우측 상단 닫기 버튼, 배경 클릭 닫기 동작을 기본으로 제공합니다.
 */
export const Modal = ({
  ariaDescribedBy,
  ariaLabel,
  ariaLabelledBy,
  children,
  closeAriaLabel,
  initialFocusRef,
  isFullScreenOnMobile = false,
  isOpen,
  isOverScene = false,
  onClose,
}: ModalProps) => {
  const [isMounted, setIsMounted] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useBodyScrollLock(isOpen && isMounted);
  const backdrop = useBackdropDismiss(onClose);
  useDialogFocusManagement({
    containerRef: frameRef,
    initialFocusRef,
    isEnabled: isOpen && isMounted,
    onEscape: onClose,
  });

  if (!isMounted || !isOpen) return null;

  return createPortal(
    <div
      {...backdrop}
      className={cx(
        backdropClass,
        isFullScreenOnMobile && fullScreenBackdropClass,
        isOverScene && sceneBackdropClass,
      )}
    >
      <div
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-modal="true"
        ref={frameRef}
        role="dialog"
        tabIndex={-1}
        className={cx(frameBaseClass, isFullScreenOnMobile && fullScreenFrameClass)}
      >
        <XButton
          ariaLabel={closeAriaLabel}
          className={cx(
            closeButtonClass,
            isFullScreenOnMobile && fullScreenCloseClass,
            isOverScene && sceneCloseClass,
          )}
          onClick={onClose}
        />
        {children}
      </div>
    </div>,
    document.body,
  );
};

const backdropClass = css({
  position: 'fixed',
  inset: '0',
  zIndex: '1200',
  backgroundColor: '[rgb(15 23 42 / 0.86)]',
  // 바탕은 화면 끝까지 덮고, 창은 노치와 홈 인디케이터를 비킵니다.
  pt: '[max(var(--spacing-4), env(safe-area-inset-top))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  pb: '[max(var(--spacing-4), env(safe-area-inset-bottom))]',
  pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  display: 'grid',
  placeItems: 'center',
  overflow: 'hidden',
});

const frameBaseClass = css({
  position: 'relative',
  borderRadius: '3xl',
  maxWidth: 'full',
  display: 'flex',
  flexDirection: 'column',
  maxHeight: 'full',
  minWidth: '0',
  minHeight: '0',
  overflow: 'hidden',
});

const closeButtonClass = css({
  position: 'absolute',
  top: '[0.6rem]',
  right: '[0.5rem]',
  zIndex: '10',
  lineHeight: 'none',
});

/* 같은 속성을 덮어써야 해서, 클래스 순서에 기대지 않도록 우선순위를 한 단계 올립니다. */
const fullScreenBackdropClass = css({
  '&&': { mdDown: { p: '0', backgroundColor: '[#101115]' } },
});

const sceneBackdropClass = css({ '&&': { backgroundColor: '[rgb(38 38 43 / 0.24)]' } });

/* 장면 위의 창은 늘 밝은 유리라, 어두운 테마에서도 X를 어둡게 둡니다. */
const sceneCloseClass = css({
  '--colors-text': 'var(--colors-zinc-800)',
  '--colors-text-subtle': 'rgb(39 39 42 / 0.1)',
  '&&': { color: 'zinc.800' },
});

const fullScreenFrameClass = css({
  '&&': { mdDown: { borderRadius: '[0]' } },
});

const fullScreenCloseClass = css({
  '&&': {
    mdDown: {
      top: '[max(0.5rem, env(safe-area-inset-top))]',
      '& span': { color: 'white' },
    },
  },
});
