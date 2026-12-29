'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import { css, cx } from 'styled-system/css';

import {
  buildGalleryHallPath,
  buildGalleryReturnHref,
  type GalleryHallId,
} from '@/entities/gallery/model/halls';
import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { Link } from '@/i18n/navigation';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';

type GalleryRoomBarProps = {
  /** 3D를 그릴 수 없으면 전환할 곳이 없습니다. */
  canToggle?: boolean;
  className?: string;
  hallId: GalleryHallId;
  isReading?: boolean;
};

/**
 * 전시실 위에 놓는 되돌아가기와 보기 전환입니다. 글 버전에서도 같은 자리에 있습니다.
 */
export const GalleryRoomBar = ({
  canToggle = true,
  className,
  hallId,
  isReading = false,
}: GalleryRoomBarProps) => {
  const t = useTranslations('Gallery');
  const pathname = buildGalleryHallPath(hallId);

  return (
    <nav
      aria-label={t('roomNavigation')}
      className={cx(barClass, isReading ? readingBarClass : roomBarClass, className)}
    >
      <Link
        aria-label={t('lobby')}
        className={backClass}
        href={buildGalleryReturnHref(hallId)}
        prefetch={false}
      >
        <ArrowUpIcon aria-hidden="true" className={backIconClass} size="md" />
      </Link>
      {canToggle ? (
        <SceneModeToggle
          href={isReading ? pathname : { pathname, query: { reading: '1' } }}
          isReading={isReading}
        />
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
  background:
    '[linear-gradient(to bottom, rgb(16 17 21 / 0.6), rgb(16 17 21 / 0.28) 50%, transparent)]',
  pointerEvents: 'none',
  '--bar-current': '#ffffff',
});

const readingBarClass = css({
  ml: '-3',
  '--bar-current': 'var(--colors-text)',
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
