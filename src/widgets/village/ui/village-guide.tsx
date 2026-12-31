import React, { useId, useRef } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { SceneBackCorner } from '@/entities/scene/ui/scene-back-button';
import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';

type VillageGuideProps = {
  onClose: () => void;
  onMenu: () => void;
};

/** 입구 안내판을 가까이 읽습니다. 같은 글을 화면낭독기에 전하고 기기에 맞는 조작법만 보여 줍니다. */
export const VillageGuide = ({ onClose, onMenu }: VillageGuideProps) => {
  const t = useTranslations('Village');
  const title = useId();
  const instructions = useId();
  const frame = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const backdrop = useBackdropDismiss(onClose);
  useDialogFocusManagement({
    containerRef: frame,
    initialFocusRef: menu,
    isEnabled: true,
    onEscape: onClose,
  });

  return (
    <section
      aria-describedby={instructions}
      aria-labelledby={title}
      aria-modal="true"
      className={viewerClass}
      {...backdrop}
      ref={frame}
      role="dialog"
      tabIndex={-1}
    >
      <SceneBackCorner label={t('guide.close')} onBack={onClose} />
      <article className={signClass}>
        <h2 className={titleClass} id={title}>
          <svg
            aria-hidden="true"
            fill="currentColor"
            height="1.2em"
            viewBox="0 0 32 32"
            width="1.2em"
          >
            <g transform="rotate(18 16 16)">
              <path d="M4 22C1 16 4 8 9 8s6 8 4 14Zm1 2h8v2a4 4 0 0 1-8 0Z" />
              <path d="M18 15c-2-6-1-14 4-14s8 8 5 14Zm0 2h8v2a4 4 0 0 1-8 0Z" />
            </g>
          </svg>
          {t('guide.title')}
        </h2>
        <p id={instructions}>
          <span className={keyClass}>{t('guide.keys')}</span>
          <span className={touchClass}>{t('guide.touch')}</span>
          {t('guide.office')}
        </p>
        <button
          aria-haspopup="dialog"
          className={menuClass}
          onClick={onMenu}
          ref={menu}
          type="button"
        >
          {t('guide.menu')}
        </button>
      </article>
    </section>
  );
};

const viewerClass = css({
  position: 'absolute',
  insetInline: '0',
  insetBlock: '[var(--scene-bleed, 0px)]',
  zIndex: '100',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  pt: '[var(--global-nav-height, 4.5rem)]',
  pb: '[max(var(--spacing-5), env(safe-area-inset-bottom))]',
  pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  backgroundColor: '[rgb(28 32 24 / 0.28)]',
});

/* 마을의 나무 테두리와 크림색 안내판을 유지하되, 글자가 커지면 판 안에서 스크롤합니다. */
const signClass = css({
  width: 'full',
  maxWidth: '[24rem]',
  maxHeight: 'full',
  '& p > span': { mb: '2' },
  overscrollBehavior: 'contain',
  overflowY: 'auto',
  px: '5',
  py: '6',
  '@media (max-height: 30rem)': {
    py: '3',
    maxWidth: '[32rem]',
    lineHeight: '[1.4]',
    '& h2': { mb: '1' },
    '& button': { mt: '2', minHeight: '11' },
  },
  textAlign: 'center',
  textWrap: 'balance',
  wordBreak: 'keep-all',
  borderRadius: '[2rem]',
  border: '[0.65rem solid #b8773f]',
  backgroundColor: '[#fff0c9]',
  backgroundImage:
    '[radial-gradient(circle at 0.45rem 0.45rem, #edbc55 0.1rem, #96571a 0.27rem, transparent 0.3rem)]',
  backgroundSize: '[calc(100% - 2.5rem) calc(100% - 2.5rem)]',
  backgroundPosition: '[0.8rem 0.8rem]',
  boxShadow: '[inset 0 2px 4px #9c591c66, 0 0.25rem #784526, 0 0.8rem 1.5rem #45240f50]',
  lineHeight: '[1.6]',
  fontWeight: 'medium',
  color: '[#492e20]',
});

const titleClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2',
  mb: '3',
  fontSize: 'xl',
  fontWeight: 'bold',
  color: '[#344e2c]',
});

const keyClass = css({ display: 'block', '@media (pointer: coarse)': { display: 'none' } });
const touchClass = css({ display: 'none', '@media (pointer: coarse)': { display: 'block' } });

const menuClass = css({
  mt: '5',
  px: '6',
  minHeight: '12',
  borderRadius: 'full',
  backgroundColor: '[#344e2c]',
  color: 'white',
  fontWeight: 'semibold',
  cursor: 'pointer',
  _focusVisible: { outline: '[2px solid #344e2c]', outlineOffset: '[3px]' },
  _hover: { backgroundColor: '[#203e20]' },
});
