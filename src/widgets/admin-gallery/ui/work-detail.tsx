'use client';

import React, { useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { GALLERY_SHOWN_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryArtworkText, GalleryState } from '@/entities/gallery/model/schema';
import type { DraftStatus } from '@/features/manage-gallery/model/use-work-drafts';
import {
  type GalleryWork,
  toWorkText,
  WORK_HALL_LABELS,
} from '@/features/manage-gallery/model/works';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import { CheckIcon, ChevronRightIcon, CloseIcon, TrashIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { fieldClass, fieldLabelClass, hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { WorkAccessList } from '@/widgets/admin-gallery/ui/work-access-list';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';
import { WorkTextFields } from '@/widgets/admin-gallery/ui/work-text-fields';

type WorkDetailProps = {
  draft: GalleryArtworkText | undefined;
  draftStatus: DraftStatus;
  label: string;
  now: number;
  onAccessChange: (ticketId: string, isOpen: boolean) => void;
  onClose: () => void;
  onDelete: () => void;
  onEdit: (text: GalleryArtworkText) => void;
  onHomeChange: (onHome: boolean) => void;
  onLockChange: (isLocked: boolean) => void;
  onMove: (hallId: GalleryHallId) => void;
  onNavigate: ((offset: -1 | 1) => void) | null;
  onRetry: () => void;
  pendingKeys: readonly string[];
  position: { index: number; total: number };
  state: GalleryState;
  work: GalleryWork;
};

/**
 * 글을 쓰는 중인지 확인합니다. 쓰는 중에는 방향키와 Esc를 화면 이동에 쓰지 않습니다.
 */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input, textarea, [contenteditable="true"]');

/**
 * 상단의 테마 메뉴처럼 열린 메뉴 안에서 누른 키인지 확인합니다. 메뉴를 닫는 Esc가 작품까지 닫지 않게 합니다.
 */
const isInMenu = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('[role="dialog"]') !== null;

/**
 * 사진 하나를 누가 볼 수 있는지 한 줄로 설명합니다.
 */
const describePhotoAccess = ({ isPublicFile }: GalleryWork, { halls }: GalleryState): string => {
  if (!isPublicFile) return '비공개 저장소에 있어서 코드가 있어야 볼 수 있어요';
  if (!halls.photo.enabled) return '사진관은 닫혀 있지만, 주소를 아는 사람은 볼 수 있어요';

  return halls.photo.isPublic
    ? '사진관에서 누구나 볼 수 있어요'
    : '사진관에는 코드가 있어야 들어오지만, 주소를 아는 사람은 볼 수 있어요';
};

/**
 * 작품 한 점을 크게 보면서 설명과 공개 범위를 고치는 화면입니다.
 * 입력 중인 글은 저장된 값으로 되돌아가지 않도록 이 화면이 따로 들고 있습니다.
 */
export const WorkDetail = ({
  draft,
  draftStatus,
  label,
  now,
  onAccessChange,
  onClose,
  onDelete,
  onEdit,
  onHomeChange,
  onLockChange,
  onMove,
  onNavigate,
  onRetry,
  pendingKeys,
  position,
  state,
  work,
}: WorkDetailProps) => {
  const [text, setText] = useState<GalleryArtworkText>(() => draft ?? toWorkText(work));
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const { hallId } = work;

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    /**
     * 방향키로 앞뒤 작품을 넘기고 Esc로 닫습니다.
     */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (isTyping(event.target) || isInMenu(event.target)) return;

      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') onNavigate?.(-1);
      if (event.key === 'ArrowRight') onNavigate?.(1);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNavigate]);

  /**
   * 화면의 글을 바꾸고 저장을 예약합니다.
   */
  const edit = (next: GalleryArtworkText) => {
    setText(next);
    onEdit(next);
  };

  return (
    <article aria-label={label} className={layoutClass}>
      <div className={pictureClass}>
        <WorkImage alt={label} className={imageClass} src={work.fullSrc} />
      </div>
      <div className={panelClass}>
        <div className={toolbarClass}>
          <IconButton label="닫기" onClick={onClose} ref={closeRef} size="sm">
            <CloseIcon aria-hidden color="current" />
          </IconButton>
          <span className={pagerClass}>
            <IconButton
              disabled={!onNavigate || position.index === 0}
              label="이전 작품"
              onClick={() => onNavigate?.(-1)}
              size="sm"
            >
              <ChevronRightIcon aria-hidden className={flipClass} color="current" />
            </IconButton>
            <span className={positionClass}>
              {position.index + 1} / {position.total}
            </span>
            <IconButton
              disabled={!onNavigate || position.index === position.total - 1}
              label="다음 작품"
              onClick={() => onNavigate?.(1)}
              size="sm"
            >
              <ChevronRightIcon aria-hidden color="current" />
            </IconButton>
          </span>
          <span className={endClass}>
            <span className={statusClass} role="status">
              {draftStatus === 'saved' ? (
                <span className={savedClass} title="저장됨">
                  <CheckIcon aria-label="저장됨" color="muted" />
                </span>
              ) : null}
              {draftStatus === 'saving' ? '저장하는 중' : null}
              {draftStatus === 'failed' ? (
                <button className={retryClass} onClick={onRetry} type="button">
                  저장 실패, 다시 저장
                </button>
              ) : null}
            </span>
            <IconButton label="삭제" onClick={onDelete} size="sm">
              <TrashIcon aria-hidden color="current" data-small />
            </IconButton>
          </span>
        </div>
        {work.isPublicFile ? (
          <div className={fieldClass}>
            <span className={fieldLabelClass}>메인 화면</span>
            <Segmented
              isFull
              label="메인 화면"
              onChange={value => onHomeChange(value === 'on')}
              options={[
                { label: '걸어두기', value: 'on' },
                { label: '내리기', value: 'off' },
              ]}
              value={work.onHome ? 'on' : 'off'}
            />
          </div>
        ) : null}
        {hallId === 'photo' ? (
          <div className={fieldClass}>
            <span className={fieldLabelClass}>볼 수 있는 사람</span>
            <Segmented
              isFull
              label="볼 수 있는 사람"
              onChange={value => {
                const isLocked = value === 'code';
                if (isLocked === work.isPublicFile && !pendingKeys.includes('photo-lock'))
                  onLockChange(isLocked);
              }}
              options={[
                { label: '누구나', value: 'everyone' },
                { label: '코드로만', value: 'code' },
              ]}
              value={work.isPublicFile ? 'everyone' : 'code'}
            />
            <p className={hintClass}>
              {pendingKeys.includes('photo-lock')
                ? '사진을 옮기는 중이에요'
                : describePhotoAccess(work, state)}
            </p>
          </div>
        ) : (
          <div className={fieldClass}>
            <span className={fieldLabelClass}>관</span>
            <Segmented
              isFull
              label="관"
              onChange={onMove}
              options={GALLERY_SHOWN_HALL_IDS.map(id => ({
                label: WORK_HALL_LABELS[id],
                value: id,
              }))}
              value={hallId}
            />
          </div>
        )}
        <div className={fieldClass}>
          <span className={fieldLabelClass}>제목과 설명</span>
          <WorkTextFields
            disabled={pendingKeys.includes('photo-lock')}
            onChange={edit}
            text={text}
          />
        </div>
        <label className={fieldClass}>
          <span className={fieldLabelClass}>기간</span>
          <Input
            maxLength={100}
            onChange={event => edit({ ...text, period: event.target.value })}
            value={text.period}
          />
        </label>
        {work.isPublicFile && state.halls.photo.isPublic ? null : (
          <div className={fieldClass}>
            <span className={fieldLabelClass}>열리는 코드</span>
            {state.halls[hallId].enabled ? null : (
              <p className={hintClass}>
                {WORK_HALL_LABELS[hallId]} 관이 닫혀 있어, 코드가 있어도 볼 수 없어요
              </p>
            )}
            <WorkAccessList
              artworkId={work.id}
              hallId={hallId}
              now={now}
              onChange={onAccessChange}
              pendingKeys={pendingKeys}
              tickets={state.tickets}
            />
          </div>
        )}
      </div>
    </article>
  );
};

const layoutClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr) 25rem]',
  alignItems: 'start',
  gap: '8',
  _desktopDown: { gridTemplateColumns: '[minmax(0, 1fr) 21rem]', gap: '6' },
  _tabletDown: { gridTemplateColumns: '[minmax(0, 1fr)]', gap: '5' },
});

const pictureClass = css({
  position: 'sticky',
  top: '0',
  display: 'grid',
  placeItems: 'center',
  minHeight: '0',
  height: '[calc(100dvh - 8.5rem)]',
  p: '16',
  borderRadius: '2xl',
  background: 'surfaceMuted',
  _desktopDown: { p: '10' },
  _tabletDown: { position: 'static', height: '[auto]', p: '6' },
});

const imageClass = css({
  minWidth: '0',
  minHeight: '0',
  maxWidth: 'full',
  maxHeight: 'full',
  borderRadius: 'xs',
  boxShadow: '[0 12px 36px rgb(0 0 0 / 0.13)]',
  _tabletDown: { maxHeight: '[36dvh]' },
});

const panelClass = css({ display: 'grid', alignContent: 'start', gap: '8', minWidth: '0' });

const toolbarClass = css({
  display: 'grid',
  gridTemplateColumns: '[1fr auto 1fr]',
  alignItems: 'center',
  color: 'muted',
  fontSize: 'sm',
  '& > :first-child': { justifySelf: 'start', ml: '-2' },
});

const pagerClass = css({ display: 'inline-flex', alignItems: 'center', gap: '1' });

const positionClass = css({ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' });

const flipClass = css({ rotate: '[180deg]' });

const endClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '1',
});

const statusClass = css({ display: 'inline-flex', fontSize: 'xs', whiteSpace: 'nowrap' });

const savedClass = css({ display: 'grid', placeItems: 'center', width: '8', height: '8' });

const retryClass = css({
  minHeight: '8',
  color: 'error',
  fontWeight: 'semibold',
  textDecoration: 'underline',
  cursor: 'pointer',
});
