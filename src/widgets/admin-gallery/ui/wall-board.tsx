'use client';

import React, { type CSSProperties, type DragEvent, useEffect, useRef, useState } from 'react';
import { css, cva } from 'styled-system/css';

import {
  HALL_WALL_HEIGHT,
  HALL_WALLS,
  type HallSlot,
  type HallWall,
  type PlacedHallId,
} from '@/entities/gallery/model/hall-walls';
import { type GalleryWork, getWorkLabel } from '@/features/manage-gallery/model/works';
import { LockIcon, PlusIcon } from '@/shared/ui/icons/app-icons';
import type { RowMenuItem } from '@/shared/ui/row-menu/row-menu';
import { hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';
import { WorkTile } from '@/widgets/admin-gallery/ui/work-tile';

type WallBoardProps = {
  getMenuActions: (work: GalleryWork) => RowMenuItem[];
  hallId: PlacedHallId;
  /** 빈 자리를 눌러 파일을 고릅니다. */
  onChooseFiles: (slotId: string | null) => void;
  onFiles: (files: File[], slotId: string | null) => void;
  onOpen: (id: string) => void;
  onPlace: (workId: string, slotId: string) => void;
  onSelect: (id: string) => void;
  onUnplace: (workId: string) => void;
  /** 파일을 놓으면 어떻게 올라가는지입니다. */
  uploadHint: string | null;
  works: readonly GalleryWork[];
};

/**
 * 벽 위의 자리를 벽에 대한 비율로 놓습니다.
 */
const toBox = (
  wall: HallWall,
  { height, width, x, y }: Pick<HallSlot, 'height' | 'width' | 'x' | 'y'>,
): CSSProperties => ({
  height: `${(height / HALL_WALL_HEIGHT) * 100}%`,
  left: `${((x - width / 2) / wall.width) * 100}%`,
  top: `${((y - height / 2) / HALL_WALL_HEIGHT) * 100}%`,
  width: `${(width / wall.width) * 100}%`,
});

/**
 * 벽을 펼쳐 놓고 자리마다 작품을 거는 화면입니다.
 * 끌어서 옮길 수 없는 손가락과 키보드는 '자리 바꾸기'로 작품을 고른 뒤 자리를 고릅니다.
 */
export const WallBoard = ({
  getMenuActions,
  hallId,
  onChooseFiles,
  onFiles,
  onOpen,
  onPlace,
  onSelect,
  onUnplace,
  uploadHint,
  works,
}: WallBoardProps) => {
  const [isMoving, setIsMoving] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const workBySlot = new Map(works.flatMap(work => (work.slotId ? [[work.slotId, work]] : [])));
  const unplaced = works.filter(({ slotId }) => slotId === null);
  const picked = works.find(({ id }) => id === pickedId);

  // 벽이 화면보다 넓으므로, 가장 자주 보는 뒷벽에서 시작합니다.
  useEffect(() => {
    const board = boardRef.current;
    const back = board?.querySelector<HTMLElement>('[data-wall="back"]');
    if (board && back) {
      board.scrollLeft = back.offsetLeft - Math.max(0, board.clientWidth - back.offsetWidth) / 2;
    }
  }, [hallId]);

  useEffect(() => {
    if (!isMoving) return;

    /**
     * 자리 바꾸기를 그만둡니다.
     */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      setIsMoving(false);
      setPickedId(null);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMoving]);

  /**
   * 끌던 상태를 모두 지웁니다.
   */
  const endDrag = () => {
    setDraggedId(null);
    setTargetId(null);
  };

  /**
   * 작품이나 파일을 놓을 수 있는 자리로 만듭니다. `null`은 벽에 걸지 않는 쪽입니다.
   */
  const createDropHandlers = (slotId: string | null) => ({
    onDragLeave: () => setTargetId(null),
    onDragOver: (event: DragEvent) => {
      if (!draggedId && !event.dataTransfer.types.includes('Files')) return;

      event.preventDefault();
      setTargetId(slotId ?? UNPLACED_ID);
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      // 바깥의 파일 놓기가 같은 파일을 한 번 더 올리지 않게 합니다.
      event.stopPropagation();
      const files = [...event.dataTransfer.files];
      if (files.length > 0) onFiles(files, slotId);
      else if (draggedId && slotId) onPlace(draggedId, slotId);
      else if (draggedId) onUnplace(draggedId);
      endDrag();
    },
  });

  /**
   * 자리를 누르면 하는 일입니다. 자리를 바꾸는 중에는 고르거나 걸고, 아니면 열거나 올립니다.
   */
  const pressSlot = (slotId: string, work: GalleryWork | undefined) => {
    if (!isMoving) {
      if (work) onOpen(work.id);
      else onChooseFiles(slotId);
    } else if (pickedId) {
      if (work?.id !== pickedId) onPlace(pickedId, slotId);
      setPickedId(null);
    } else if (work) setPickedId(work.id);
  };

  /**
   * 자리 하나입니다.
   */
  const renderSlot = (wall: HallWall, slot: HallSlot, index: number) => {
    const work = workBySlot.get(slot.id);
    const name = `${wall.label} ${index + 1}`;
    const label = work ? getWorkLabel(works, work) : '비어 있음';

    return (
      <button
        aria-label={
          isMoving && pickedId
            ? `${name}에 걸기, ${label}`
            : work
              ? `${name}, ${label} ${isMoving ? '고르기' : '열기'}`
              : `${name}에 올리기`
        }
        aria-pressed={isMoving ? work !== undefined && work.id === pickedId : undefined}
        className={slotClass({
          isEmpty: !work,
          isCropped: slot.align === 'film' || slot.align === 'cover',
          isPicked: work !== undefined && (work.id === pickedId || work.id === draggedId),
          isTarget: targetId === slot.id,
        })}
        data-slot={slot.id}
        data-work-id={work?.id}
        disabled={isMoving && !pickedId && !work}
        draggable={work !== undefined}
        key={slot.id}
        onClick={() => pressSlot(slot.id, work)}
        onDragEnd={endDrag}
        onDragStart={event => {
          if (!work) return;

          event.dataTransfer.effectAllowed = 'move';
          setDraggedId(work.id);
        }}
        style={toBox(wall, slot)}
        title={work ? label : undefined}
        type="button"
        {...createDropHandlers(slot.id)}
      >
        {work ? (
          <WorkImage
            alt=""
            className={imageClass({ align: slot.align })}
            draggable={false}
            loading="lazy"
            src={work.thumbSrc}
          />
        ) : (
          <PlusIcon aria-hidden color="current" size="sm" />
        )}
        {work && hallId === 'photo' && !work.isPublicFile ? (
          <span className={lockClass} title="코드로만 볼 수 있어요">
            <LockIcon aria-hidden color="current" size={10} />
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <div className={rootClass}>
      <div className={headClass}>
        <p aria-live="polite" className={hintClass}>
          {picked
            ? `${getWorkLabel(works, picked)}을(를) 걸 자리를 골라주세요`
            : isMoving
              ? '옮길 작품을 골라주세요'
              : '끌어서 자리를 옮기고, 빈 자리에는 그림을 끌어다 놓아요'}
        </p>
        <button
          aria-pressed={isMoving}
          className={moveClass}
          onClick={() => {
            setIsMoving(!isMoving);
            setPickedId(null);
          }}
          type="button"
        >
          {isMoving ? '끝내기' : '자리 바꾸기'}
        </button>
      </div>
      <div aria-label="펼친 벽" className={boardClass} ref={boardRef} role="group">
        {HALL_WALLS[hallId].map(wall => (
          <section
            aria-label={wall.label}
            className={wallClass}
            data-wall={wall.id}
            key={wall.id}
            style={{ '--wall-width': wall.width } as CSSProperties}
          >
            <div className={surfaceClass} style={{ '--wall-color': wall.color } as CSSProperties}>
              {wall.boards.map(board => (
                <span
                  aria-hidden
                  className={panelClass}
                  key={`${board.x}:${board.y}`}
                  style={{ ...toBox(wall, board), backgroundColor: board.color }}
                />
              ))}
              {wall.slots.map((slot, index) => renderSlot(wall, slot, index))}
            </div>
            <h2 className={wallNameClass}>
              {wall.label}
              <small>
                {wall.slots.filter(({ id }) => workBySlot.has(id)).length}/{wall.slots.length}
              </small>
            </h2>
          </section>
        ))}
      </div>
      <section
        aria-label="벽에 걸지 않은 작품"
        className={trayClass({ isTarget: targetId === UNPLACED_ID })}
        {...createDropHandlers(null)}
      >
        <h2 className={trayTitleClass}>
          벽에 걸지 않은 작품
          <small>{unplaced.length}</small>
          {picked?.slotId ? (
            <button
              className={moveClass}
              onClick={() => {
                onUnplace(picked.id);
                setPickedId(null);
              }}
              type="button"
            >
              벽에서 내리기
            </button>
          ) : null}
        </h2>
        <ul aria-label="벽에 걸지 않은 작품" className={gridClass}>
          {unplaced.map(work => (
            <WorkTile
              isDragging={draggedId === work.id}
              isDropTarget={false}
              isSelected={pickedId === work.id}
              isSelecting={isMoving}
              key={work.id}
              label={getWorkLabel(works, work)}
              menuActions={getMenuActions(work)}
              onDragEnd={endDrag}
              onDragOver={() => undefined}
              onDragStart={event => {
                event.dataTransfer.effectAllowed = 'move';
                setDraggedId(work.id);
              }}
              onDrop={() => undefined}
              onOpen={() => onOpen(work.id)}
              onSelect={() => {
                if (isMoving) setPickedId(pickedId === work.id ? null : work.id);
                else onSelect(work.id);
              }}
              showsHall={null}
              work={work}
            />
          ))}
          <li className={addItemClass}>
            <button
              aria-label="벽에 걸지 않고 올리기"
              className={addClass}
              onClick={() => onChooseFiles(null)}
              type="button"
            >
              <PlusIcon aria-hidden color="current" />
            </button>
          </li>
        </ul>
        {uploadHint ? <p className={hintClass}>{uploadHint}</p> : null}
      </section>
    </div>
  );
};

/** 자리 이름과 겹치지 않는, 벽에 걸지 않는 쪽의 표시입니다. */
const UNPLACED_ID = 'unplaced';

const rootClass = css({ display: 'grid', gap: '6', minWidth: '0' });

const headClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '4',
});

const moveClass = css({
  flex: 'none',
  minHeight: '10',
  px: '4',
  borderRadius: 'full',
  background: 'surfaceMuted',
  fontSize: 'sm',
  cursor: 'pointer',
  touchAction: 'manipulation',
  '&[aria-pressed="true"]': { background: 'text', color: 'surface' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

/* 1m를 같은 길이로 그려, 벽과 자리의 크기가 실제 방과 같은 비율입니다. */
const boardClass = css({
  '--meter': { base: '7.5rem', md: '7rem' },
  position: 'relative',
  display: 'flex',
  gap: '[1px]',
  minWidth: '0',
  pb: '3',
  overflowX: 'auto',
  overscrollBehaviorX: 'contain',
  '& > [data-wall^="part"]': { ml: '6' },
  '& > [data-wall^="part"] + [data-wall^="part"]': { ml: '0' },
});

const wallClass = css({ flex: 'none', width: '[calc(var(--wall-width) * var(--meter))]' });

const surfaceClass = css({
  position: 'relative',
  height: '[calc(2.6 * var(--meter))]',
  overflow: 'hidden',
  background: '[color-mix(in srgb, var(--wall-color) 42%, var(--colors-surface))]',
});

const panelClass = css({ position: 'absolute', opacity: '0.55' });

const wallNameClass = css({
  display: 'flex',
  gap: '2',
  pt: '2',
  fontSize: 'sm',
  fontWeight: 'medium',
  '& small': { color: 'muted', fontVariantNumeric: 'tabular-nums' },
});

const slotClass = cva({
  base: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    touchAction: 'manipulation',
    color: 'muted',
    transition: '[opacity 150ms ease]',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
    _disabled: { cursor: 'default', opacity: '0.5' },
  },
  variants: {
    isEmpty: {
      false: {},
      true: {
        border: '[1px dashed var(--colors-border-strong)]',
        borderRadius: 'sm',
        background: '[color-mix(in srgb, var(--colors-surface) 70%, transparent)]',
        '@media (hover: hover)': { _hover: { color: 'text', borderColor: 'text' } },
      },
    },
    isCropped: { false: {}, true: { overflow: 'hidden' } },
    isPicked: { false: {}, true: { opacity: '0.4' } },
    isTarget: {
      false: {},
      true: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
    },
  },
});

const imageClass = cva({
  base: {
    width: 'full',
    height: 'full',
    minWidth: '0',
    minHeight: '0',
    filter: '[drop-shadow(0 1px 2px rgb(0 0 0 / 0.28))]',
  },
  variants: {
    align: {
      center: { objectFit: 'contain' },
      cover: { objectFit: 'cover' },
      film: { objectFit: 'cover', filter: '[sepia(0.55) saturate(1.5)]' },
      top: { objectFit: 'contain', objectPosition: 'top' },
    },
  },
});

const lockClass = css({
  position: 'absolute',
  right: '0',
  bottom: '0',
  display: 'grid',
  placeItems: 'center',
  width: '4',
  height: '4',
  borderRadius: 'full',
  color: 'zinc.900',
  background: '[rgb(255 255 255 / 0.92)]',
  pointerEvents: 'none',
});

const trayClass = cva({
  base: { display: 'grid', gap: '3', borderRadius: 'xl' },
  variants: {
    isTarget: {
      false: {},
      true: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[8px]' },
    },
  },
});

const trayTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  minHeight: '10',
  fontSize: 'sm',
  fontWeight: 'semibold',
  '& small': { color: 'muted', fontWeight: 'normal', fontVariantNumeric: 'tabular-nums' },
});

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(6rem, 1fr))]',
  gap: '3',
  listStyle: 'none',
});

const addItemClass = css({ aspectRatio: 'square', display: 'grid' });

const addClass = css({
  display: 'grid',
  placeItems: 'center',
  borderRadius: 'xl',
  border: '[1px dashed var(--colors-border-strong)]',
  color: 'muted',
  cursor: 'pointer',
  touchAction: 'manipulation',
  '@media (hover: hover)': { _hover: { color: 'text', borderColor: 'text' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});
