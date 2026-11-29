'use client';

import React, { type DragEvent, useState } from 'react';
import { css, cva } from 'styled-system/css';

import {
  type GalleryWork,
  WORK_HALL_LABELS,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { CheckIcon, HomeIcon, KebabIcon, SelectIcon } from '@/shared/ui/icons/app-icons';
import { Popover } from '@/shared/ui/popover/popover';
import { IconButton, iconButtonClass } from '@/widgets/admin-gallery/ui/icon-button';
import { MenuItem, menuPanelClass } from '@/widgets/admin-gallery/ui/menu-item';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

export type WorkMenuAction = { isDanger?: boolean; label: string; onSelect: () => void };

type WorkTileProps = {
  aspect: number;
  isDragging: boolean;
  isDropTarget: boolean;
  isSelected: boolean;
  isSelecting: boolean;
  label: string;
  menuActions: WorkMenuAction[];
  onDragEnd: () => void;
  onDragOver: (event: DragEvent) => void;
  onDragStart: ((event: DragEvent) => void) | null;
  onDrop: (event: DragEvent) => void;
  onMeasure: (aspect: number) => void;
  onOpen: () => void;
  onSelect: () => void;
  showsHall: WorkHallId | null;
  work: GalleryWork;
};

const TILE_HEIGHT_REM = 13;
const MOBILE_TILE_HEIGHT_REM = 8;

/**
 * 작품 한 점입니다. 너비를 비율만큼 나눠 가져서 한 줄의 높이가 같아집니다.
 */
export const WorkTile = ({
  aspect,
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
  onMeasure,
  onOpen,
  onSelect,
  showsHall,
  work,
}: WorkTileProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  /**
   * 이미지를 받은 뒤 실제 비율을 알립니다.
   */
  const measure = (image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) {
      onMeasure(image.naturalWidth / image.naturalHeight);
    }
  };

  return (
    <li
      className={tileClass({ isDragging, isDropTarget, isMenuOpen })}
      draggable={onDragStart !== null}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragStart={onDragStart ?? undefined}
      onDrop={onDrop}
      style={
        {
          '--tile-aspect': aspect,
          '--tile-height': `${TILE_HEIGHT_REM}rem`,
          '--tile-height-mobile': `${MOBILE_TILE_HEIGHT_REM}rem`,
        } as React.CSSProperties
      }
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
          onLoad={event => measure(event.currentTarget)}
          ref={measure}
          src={work.thumbSrc}
        />
        {isSelecting ? null : (
          <span aria-hidden className={captionClass} data-overlay="">
            <b className={captionTitleClass}>{work.title}</b>
            {showsHall ? <small>{WORK_HALL_LABELS[showsHall]}</small> : null}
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
          <Popover
            isOpen={isMenuOpen}
            onOpenChange={setIsMenuOpen}
            panelClassName={menuPanelClass}
            panelLabel={`${label} 메뉴`}
            triggerAriaLabel={`${label} 메뉴 열기`}
            triggerClassName={iconButtonClass({ size: 'sm', tone: 'overlay' })}
            triggerContent={<KebabIcon aria-hidden color="current" data-small size={13} />}
          >
            {({ closePopover }) =>
              menuActions.map(({ isDanger, label: actionLabel, onSelect: onActionSelect }) => (
                <MenuItem
                  isDanger={isDanger}
                  key={actionLabel}
                  onClick={() => {
                    closePopover();
                    onActionSelect();
                  }}
                >
                  {actionLabel}
                </MenuItem>
              ))
            }
          </Popover>
        </div>
      )}
      {work.onHome ? (
        <span className={homeBadgeClass} title="메인에 걸려 있어요">
          <HomeIcon aria-hidden color="current" size="sm" />
        </span>
      ) : null}
    </li>
  );
};

const tileClass = cva({
  base: {
    position: 'relative',
    flexGrow: '[calc(var(--tile-aspect) * 100)]',
    flexBasis: '[calc(var(--tile-aspect) * var(--tile-height))]',
    aspectRatio: '[var(--tile-aspect)]',
    minWidth: '0',
    maxWidth: 'full',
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
  width: '6',
  height: '6',
  display: 'grid',
  placeItems: 'center',
  borderRadius: 'full',
  color: 'zinc.900',
  background: '[rgb(255 255 255 / 0.92)]',
});
