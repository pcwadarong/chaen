'use client';

import React, { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { Button } from '@/shared/ui/button/button';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';
import { XButton } from '@/shared/ui/x-button/x-button';

type SceneReaderProps = {
  children: ReactNode;
  /** 읽는 것이 바뀌면 달라지는 값입니다. 같은 창에서 다른 글을 열 때 맨 위부터 보여 줍니다. */
  contentKey: string;
  /** 한 단계 돌아갑니다. 휴대폰의 왼쪽 위 화살표가 부릅니다. */
  onBack: () => void;
  /** 창을 닫고 3D로 돌아갑니다. */
  onClose: () => void;
  /** 원문 링크가 페이지를 바꾸기 전에 같은 창에서 읽을 수 있는지 확인합니다. */
  onContentClickCapture: React.MouseEventHandler<HTMLDivElement>;
  /** 창의 이름입니다. */
  title: string;
};

/**
 * 3D를 떠나지 않고 글을 읽는 자리입니다. 넓은 화면에서는 장면 위의 창이고,
 * 휴대폰에서는 세로로 들든 가로로 들든 화면을 꽉 채우고 왼쪽 위에 돌아가는 화살표를 둔 한 페이지로 보입니다.
 */
export const SceneReader = ({
  children,
  contentKey,
  onBack,
  onClose,
  onContentClickCapture,
  title,
}: SceneReaderProps) => {
  const t = useTranslations('Scene');
  const locale = useLocale();
  const frame = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useBodyScrollLock(true);
  const backdrop = useBackdropDismiss(onClose);
  useDialogFocusManagement({
    containerRef: frame,
    initialFocusRef: content,
    isEnabled: true,
    onEscape: onClose,
  });
  // 주소가 바뀌어 열리는 창이라 위의 effect보다 먼저 뒤의 버튼이 `inert`로 초점을 잃습니다. 그 전에 기억합니다.
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    // 효과가 다시 실행되어도 이미 비활성화된 바깥의 body로 덮어쓰지 않습니다.
    opener.current ??= document.activeElement;
  }, []);
  useEffect(
    () => () => {
      if (opener.current instanceof HTMLElement && opener.current !== document.body)
        opener.current.focus({ preventScroll: true });
    },
    [],
  );
  const shown = useRef(contentKey);
  useLayoutEffect(() => {
    if (shown.current === contentKey) return;
    shown.current = contentKey;
    content.current?.scrollTo({ top: 0 });
    // 누른 링크가 사라져도 키보드로 이어 읽을 수 있게 본문으로 초점을 옮깁니다.
    content.current?.focus({ preventScroll: true });
  }, [contentKey]);

  return createPortal(
    <div className={backdropClass} lang={locale} {...backdrop}>
      <section
        aria-label={title}
        aria-modal="true"
        className={frameClass}
        ref={frame}
        role="dialog"
        tabIndex={-1}
      >
        <header className={headerClass}>
          <Button
            aria-label={t('readerBack')}
            className={backClass}
            onClick={onBack}
            size="sm"
            tone="black"
            type="button"
            variant="ghost"
          >
            <ArrowUpIcon aria-hidden="true" className={backIconClass} color="current" size={24} />
          </Button>
          <span className={titleClass}>{title}</span>
          <XButton ariaLabel={t('readerClose')} className={closeClass} onClick={onClose} />
        </header>
        <div
          aria-label={title}
          className={contentClass}
          ref={content}
          onClickCapture={onContentClickCapture}
          role="region"
          tabIndex={0}
        >
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
};

/* 휴대폰은 가로로 들면 폭이 넓어져서 높이도 함께 봅니다. 아래의 조건은 모두 같은 값이어야 합니다. */
const backdropClass = css({
  position: 'fixed',
  inset: '0',
  zIndex: '1100',
  display: 'grid',
  placeItems: 'center',
  bg: '[rgb(24 24 27 / .38)]',
  p: '0',
  '@media (min-width: 48rem) and (min-height: 30rem)': { p: '[min(3dvh, 2rem)]' },
});

const frameClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: 'full',
  height: 'full',
  minHeight: '0',
  maxHeight: '[100dvh]',
  backgroundColor: 'surface',
  color: 'text',
  overflow: 'hidden',
  boxShadow: '[0 1rem 4rem rgb(0 0 0 / .24)]',
  '@media (min-width: 48rem) and (min-height: 30rem)': {
    maxWidth: '[52rem]',
    maxHeight: '[88dvh]',
    borderRadius: '2xl',
  },
});

const headerClass = css({
  flexShrink: '0',
  display: 'flex',
  alignItems: 'center',
  gap: '1',
  fontSize: 'sm',
  fontWeight: 'semibold',
  pl: '[max(.5rem, env(safe-area-inset-left))]',
  pr: '[max(.5rem, env(safe-area-inset-right))]',
  pt: '[max(.25rem, env(safe-area-inset-top))]',
  pb: '1',
  borderBottomWidth: '1px',
  borderColor: 'border',
  '@media (min-width: 48rem) and (min-height: 30rem)': {
    pl: '[max(1rem, env(safe-area-inset-left))]',
  },
});

const titleClass = css({
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const buttonSize = { width: '[2.75rem]', height: '[2.75rem]', p: '0', flexShrink: '0' } as const;
/* 화살표와 X는 화면 폭에 따라 하나만 보입니다. 숨은 쪽에는 초점도 가지 않습니다. */
const backClass = css({
  '&&': buttonSize,
  '@media (min-width: 48rem) and (min-height: 30rem)': { '&&': { display: 'none' } },
});
const closeClass = css({
  '&&': buttonSize,
  '@media not ((min-width: 48rem) and (min-height: 30rem))': { '&&': { display: 'none' } },
});
const backIconClass = css({ transform: '[rotate(-90deg)]' });

const contentClass = css({
  flex: '1',
  minHeight: '0',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  touchAction: 'pan-y pinch-zoom',
  userSelect: 'text',
  overflowWrap: 'anywhere',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[-2px]' },
});
