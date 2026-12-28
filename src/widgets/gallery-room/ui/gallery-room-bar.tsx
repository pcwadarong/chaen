'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import { css, cx } from 'styled-system/css';

import {
  buildGalleryHallPath,
  buildGalleryReturnHref,
  type GalleryHallId,
} from '@/entities/gallery/model/halls';
import { Link } from '@/i18n/navigation';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';

type GalleryRoomBarProps = {
  /** 3D를 그릴 수 없으면 전환할 곳이 없습니다. */
  canToggle?: boolean;
  className?: string;
  hallId: GalleryHallId;
  isReading?: boolean;
  /** 작품 앞에 서 있을 때는 로비로 나가는 대신 방 전체로 물러납니다. */
  onBack?: () => void;
};

/**
 * 전시실 위에 놓는 되돌아가기와 보기 전환입니다. 글 버전에서도 같은 자리에 있습니다.
 */
export const GalleryRoomBar = ({
  canToggle = true,
  className,
  hallId,
  isReading = false,
  onBack,
}: GalleryRoomBarProps) => {
  const t = useTranslations('Gallery');
  const pathname = buildGalleryHallPath(hallId);

  return (
    <nav
      aria-label={t('roomNavigation')}
      className={cx(barClass, isReading ? readingBarClass : roomBarClass, className)}
    >
      <Link
        aria-label={onBack ? t('wholeRoom') : t('backToLobby')}
        className={backClass}
        href={buildGalleryReturnHref(hallId)}
        onClick={event => {
          if (!onBack || event.metaKey || event.ctrlKey || event.shiftKey) return;

          event.preventDefault();
          onBack();
        }}
        prefetch={false}
      >
        <ArrowUpIcon aria-hidden="true" className={backIconClass} size="md" />
      </Link>
      {canToggle ? (
        <Link
          aria-label={isReading ? t('showRoom') : t('showReading')}
          className={toggleClass}
          href={isReading ? pathname : { pathname, query: { reading: '1' } }}
          prefetch={false}
        >
          <span className={modeClass} data-current={!isReading}>
            3D
          </span>
          <span className={modeClass} data-current={isReading}>
            Lo-fi
          </span>
        </Link>
      ) : null}
    </nav>
  );
};

const barClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
});

/* 버튼마다 바탕을 칠하는 대신 방의 위쪽을 어둡게 덮어, 밝은 벽에서도 읽히게 합니다. */
const roomBarClass = css({
  position: 'absolute',
  top: '0',
  insetInline: '0',
  pl: {
    base: '[max(var(--spacing-2), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  },
  pr: {
    base: '[max(var(--spacing-2), env(safe-area-inset-right))]',
    md: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  },
  pt: { base: '2', md: '3' },
  pb: '12',
  // 꽉 채운 방에서는 어두운 바탕을 화면 끝까지 칠하고, 버튼은 위에 얹힌 메뉴 아래로 내립니다.
  '[data-app-immersive] &': {
    pt: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem))]',
  },
  background:
    '[linear-gradient(to bottom, rgb(16 17 21 / 0.6), rgb(16 17 21 / 0.28) 50%, transparent)]',
  pointerEvents: 'none',
  '--bar-line': 'rgb(255 255 255 / 0.28)',
  '--bar-text': 'rgb(255 255 255 / 0.72)',
  '--bar-current': '#ffffff',
  '--bar-thumb': 'rgb(255 255 255 / 0.2)',
});

const readingBarClass = css({
  ml: '-3',
  '--bar-line': 'var(--colors-border)',
  '--bar-text': 'var(--colors-muted)',
  '--bar-current': 'var(--colors-text)',
  '--bar-thumb': 'var(--colors-surface-muted)',
});

const backClass = css({
  display: 'grid',
  placeItems: 'center',
  width: '11',
  height: '11',
  borderRadius: 'full',
  color: '[var(--bar-current)]',
  pointerEvents: 'auto',
  transition: '[transform 160ms cubic-bezier(0.23, 1, 0.32, 1)]',
  _active: { transform: '[scale(0.94)]' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const backIconClass = css({ transform: '[rotate(-90deg)]' });

const toggleClass = css({
  display: 'flex',
  alignItems: 'center',
  height: '11',
  p: '1',
  borderRadius: 'full',
  border: '[1px solid var(--bar-line)]',
  fontSize: 'sm',
  pointerEvents: 'auto',
  transition: '[transform 160ms cubic-bezier(0.23, 1, 0.32, 1)]',
  _active: { transform: '[scale(0.97)]' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const modeClass = css({
  display: 'grid',
  placeItems: 'center',
  height: 'full',
  px: '4',
  borderRadius: 'full',
  color: '[var(--bar-text)]',
  '&[data-current="true"]': {
    background: '[var(--bar-thumb)]',
    color: '[var(--bar-current)]',
    fontWeight: 'medium',
  },
});
