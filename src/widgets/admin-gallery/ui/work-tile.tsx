'use client';

import React, { type DragEvent, useState } from 'react';
import { css, cva } from 'styled-system/css';

import {
  type GalleryWork,
  WORK_HALL_LABELS,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import { CheckIcon, HomeIcon, LockIcon, SelectIcon } from '@/shared/ui/icons/app-icons';
import { RowMenu, type RowMenuItem } from '@/shared/ui/row-menu/row-menu';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type WorkTileProps = {
  isDragging: boolean;
  isDropTarget: boolean;
  isSelected: boolean;
  isSelecting: boolean;
  label: string;
  menuActions: readonly RowMenuItem[];
  onDragEnd: () => void;
  onDragOver: (event: DragEvent) => void;
  onDragStart: ((event: DragEvent) => void) | null;
  onDrop: (event: DragEvent) => void;
  onOpen: () => void;
  onSelect: () => void;
  showsHall: WorkHallId | null;
  work: GalleryWork;
};

/**
 * 작품 한 점입니다. 관리 화면에서는 모두 같은 크기로 작게 보여줍니다.
 */
export const WorkTile = ({
  isDragging,
  isDropTarget,
  isSelected,
  isSelecting,
  label,
  menuActions,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onOpen,
  onSelect,
  showsHall,
  work,
}: WorkTileProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <li
      className={tileClass({ isDragging, isDropTarget, isMenuOpen })}
      draggable={onDragStart !== null}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragStart={onDragStart ?? undefined}
      onDrop={onDrop}
    >
      <button
        aria-label={isSelecting ? `${label} 선택` : `${label} 열기`}
        aria-pressed={isSelecting ? isSelected : undefined}
        className={imageButtonClass({ isSelected })}
        data-work-id={work.id}
        onClick={isSelecting ? onSelect : onOpen}
        type="button"
      >
        <WorkImage
          alt=""
          className={imageClass}
          draggable={false}
          loading="lazy"
          src={work.thumbSrc}
        />
        {isSelecting ? null : (
          <span aria-hidden className={captionClass} data-overlay="">
            <b className={captionTitleClass}>{work.title}</b>
            {showsHall ? (
              <small className={captionHallClass}>{WORK_HALL_LABELS[showsHall]}</small>
            ) : null}
          </span>
        )}
      </button>
      {isSelecting ? (
        <span aria-hidden className={markClass({ isSelected })}>
          <CheckIcon color="current" size="sm" />
        </span>
      ) : (
        <div className={actionsClass} data-overlay="">
          <IconButton label={`${label} 선택`} onClick={onSelect} size="sm" tone="overlay">
            <SelectIcon aria-hidden color="current" />
          </IconButton>
          <RowMenu
            isOpen={isMenuOpen}
            items={menuActions}
            label={label}
            onOpenChange={setIsMenuOpen}
            tone="overlay"
          />
        </div>
      )}
      {work.onHome ? (
        <span className={homeBadgeClass} title="메인에 걸려 있어요">
          <HomeIcon aria-hidden color="current" size="sm" />
        </span>
      ) : null}
      {work.hallId === 'photo' && !work.isPublicFile ? (
        <span className={homeBadgeClass} title="코드로만 볼 수 있어요">
          <LockIcon aria-hidden color="current" size="sm" />
        </span>
      ) : null}
    </li>
  );
};

const tileClass = cva({
  base: {
    position: 'relative',
    aspectRatio: 'square',
    minWidth: '0',
    borderRadius: 'xl',
    transition: '[opacity 150ms ease]',
    _mobileLargeDown: {
      flexBasis: '[calc(var(--tile-aspect) * var(--tile-height-mobile))]',
    },
    '& [data-overlay]': { opacity: '0', transition: '[opacity 150ms ease]' },
    '&:focus-within [data-overlay]': { opacity: '1' },
    '@media (hover: hover)': { '&:hover [data-overlay]': { opacity: '1' } },
    // 손가락으로는 올려둘 수 없어, 메뉴를 항상 보여줍니다.
    '@media (hover: none)': { '& div[data-overlay]': { opacity: '1' } },
  },
  variants: {
    isDragging: { false: {}, true: { opacity: '0.35' } },
    isDropTarget: {
      false: {},
      true: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[3px]' },
    },
    isMenuOpen: { false: {}, true: { zIndex: '3', '& [data-overlay]': { opacity: '1' } } },
  },
});

const imageButtonClass = cva({
  base: {
    position: 'absolute',
    inset: '0',
    overflow: 'hidden',
    borderRadius: 'xl',
    background: 'surfaceMuted',
    cursor: 'pointer',
    touchAction: 'manipulation',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
  },
  variants: {
    isSelected: {
      false: {},
      true: { outline: '[3px solid var(--colors-primary)]', outlineOffset: '[-3px]' },
    },
  },
});

const imageClass = css({ width: 'full', height: 'full', objectFit: 'cover', display: 'block' });

const captionClass = css({
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: '2',
  px: '3',
  py: '2.5',
  color: 'white',
  fontSize: 'xs',
  textAlign: 'left',
  background:
    '[linear-gradient(rgb(0 0 0 / 0.34), transparent 38%, transparent 55%, rgb(0 0 0 / 0.6))]',
  '@media (hover: none)': { display: 'none' },
});

const captionTitleClass = css({ fontSize: 'sm', fontWeight: 'semibold', lineClamp: '1' });

const captionHallClass = css({ flex: 'none', lineClamp: '1' });

const actionsClass = css({
  position: 'absolute',
  top: '1',
  insetInline: '1',
  display: 'flex',
  justifyContent: 'space-between',
  pointerEvents: 'none',
  '& > *': { pointerEvents: 'auto' },
  '@media (hover: none)': {
    '& button': { filter: '[drop-shadow(0 0 3px rgb(0 0 0 / 0.7))]' },
    '& > span:first-child': { display: 'none' },
    justifyContent: 'flex-end',
  },
});

const markClass = cva({
  base: {
    position: 'absolute',
    top: '2.5',
    left: '2.5',
    width: '6',
    height: '6',
    display: 'grid',
    placeItems: 'center',
    borderRadius: 'full',
    pointerEvents: 'none',
  },
  variants: {
    isSelected: {
      false: {
        color: '[transparent]',
        background: '[rgb(0 0 0 / 0.25)]',
        border: '[2px solid white]',
      },
      true: { color: 'primaryContrast', background: 'primary' },
    },
  },
});

const homeBadgeClass = css({
  position: 'absolute',
  right: '2',
  bottom: '2',
  display: 'grid',
  placeItems: 'center',
  width: '6',
  height: '6',
  borderRadius: 'full',
  pointerEvents: 'none',
  color: 'zinc.900',
  background: '[rgb(255 255 255 / 0.92)]',
});
