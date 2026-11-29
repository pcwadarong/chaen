'use client';

import React, { type FormEvent, useRef, useState } from 'react';
import { css, cva } from 'styled-system/css';

import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  buildGalleryImageUrl,
  type GalleryState,
  type GalleryTicketSettings,
} from '@/entities/gallery/model/schema';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { WORK_HALL_LABELS } from '@/features/manage-gallery/model/works';
import { Button } from '@/shared/ui/button/button';
import { CheckIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';
import { Modal } from '@/shared/ui/modal/modal';
import { formatExpiry, listGrantedArtworks } from '@/widgets/admin-gallery/model/describe-ticket';
import { fieldClass, fieldLabelClass, hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { LockSwitch } from '@/widgets/admin-gallery/ui/lock-switch';
import { Segmented } from '@/widgets/admin-gallery/ui/segmented';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type TicketModalProps = {
  initialSettings: GalleryTicketSettings;
  isNew: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (settings: GalleryTicketSettings) => void;
  state: GalleryState;
};

const EXPIRY_PRESETS = [
  { days: 7, label: '1주', value: '7' },
  { days: 30, label: '1달', value: '30' },
  { days: 90, label: '3달', value: '90' },
] as const;

type ExpiryValue = (typeof EXPIRY_PRESETS)[number]['value'] | 'none';

/**
 * 새 코드를 만들거나 코드의 범위와 기한을 고치는 창입니다.
 */
export const TicketModal = ({
  initialSettings,
  isNew,
  isPending,
  onClose,
  onSubmit,
  state,
}: TicketModalProps) => {
  const [label, setLabel] = useState(initialSettings.label);
  const [expiresOn, setExpiresOn] = useState(initialSettings.expiresOn);
  const [grants, setGrants] = useState(() =>
    initialSettings.grants.filter(({ artworkIds }) => artworkIds?.length !== 0),
  );
  const labelRef = useRef<HTMLInputElement | null>(null);
  const preset: ExpiryValue | null =
    expiresOn === null
      ? 'none'
      : (EXPIRY_PRESETS.find(({ days }) => getKoreanDate(days) === expiresOn)?.value ?? null);
  const workCount = listGrantedArtworks(grants, state.artworks).length;
  const isDirty =
    label !== initialSettings.label ||
    expiresOn !== initialSettings.expiresOn ||
    JSON.stringify(grants) !==
      JSON.stringify(initialSettings.grants.filter(({ artworkIds }) => artworkIds?.length !== 0));

  /**
   * 한 관의 범위를 바꿉니다. `undefined`는 닫힘, `null`은 관 전체입니다.
   */
  const setGrant = (hallId: GalleryHallId, artworkIds: string[] | null | undefined) =>
    setGrants(previous => [
      ...previous.filter(grant => grant.hallId !== hallId),
      ...(artworkIds === undefined || artworkIds?.length === 0 ? [] : [{ artworkIds, hallId }]),
    ]);

  /**
   * 고친 내용이 있으면 한 번 물어본 뒤 닫습니다.
   */
  const close = () => {
    if (!isDirty || window.confirm('저장하지 않은 내용이 있어요. 닫을까요?')) onClose();
  };

  /**
   * 입력한 설정을 넘깁니다.
   */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isPending) onSubmit({ enabled: initialSettings.enabled, expiresOn, grants, label });
  };

  return (
    <Modal
      ariaLabel={isNew ? '새 코드' : `${initialSettings.label} 코드`}
      closeAriaLabel="닫기"
      initialFocusRef={labelRef}
      isOpen
      onClose={close}
    >
      <form className={formClass} onSubmit={submit}>
        <div className={settingsClass}>
          <h2 className={headingClass}>{isNew ? '새 코드' : '코드 수정'}</h2>
          <label className={fieldClass}>
            <span className={fieldLabelClass}>받는 사람</span>
            <Input
              maxLength={60}
              onChange={event => setLabel(event.target.value)}
              ref={labelRef}
              required
              value={label}
            />
          </label>
          <div className={fieldClass}>
            <span className={fieldLabelClass}>기한</span>
            <Segmented
              isFull
              label="기한"
              onChange={value =>
                setExpiresOn(value === 'none' ? null : getKoreanDate(Number(value)))
              }
              options={[
                ...EXPIRY_PRESETS.map(({ label: presetLabel, value }) => ({
                  label: presetLabel,
                  value,
                })),
                { ariaLabel: '무기한', label: '∞', value: 'none' },
              ]}
              value={preset}
            />
            {/* 날짜 글자가 곧 달력을 여는 버튼입니다. */}
            <label className={dateClass}>
              <span>
                {expiresOn ? `${formatExpiry(expiresOn)} 밤까지` : '기한 없이 볼 수 있어요'}
              </span>
              <input
                aria-label="만료일"
                className={dateInputClass}
                onChange={event => setExpiresOn(event.target.value || null)}
                onClick={event => event.currentTarget.showPicker?.()}
                type="date"
                value={expiresOn ?? ''}
              />
            </label>
          </div>
          <div className={submitClass}>
            {grants.length === 0 ? <p className={hintClass}>볼 수 있는 작품을 골라주세요</p> : null}
            <Button
              className={submitButtonClass}
              disabled={isPending || grants.length === 0}
              tone="primary"
              type="submit"
              variant="solid"
            >
              {isPending
                ? '저장하는 중'
                : isNew
                  ? workCount > 0
                    ? `${workCount}점이 보이는 코드 만들기`
                    : '코드 만들기'
                  : '저장'}
            </Button>
          </div>
        </div>
        <div className={hallsClass}>
          {GALLERY_HALL_IDS.map(hallId => {
            const artworks = state.artworks.filter(artwork => artwork.hallId === hallId);
            const artworkIds = grants.find(grant => grant.hallId === hallId)?.artworkIds;
            const openIds = new Set(
              artworkIds === null ? artworks.map(({ id }) => id) : (artworkIds ?? []),
            );
            const isClosed = !state.halls[hallId].enabled;

            return (
              <section aria-label={WORK_HALL_LABELS[hallId]} className={hallClass} key={hallId}>
                <header className={hallHeadClass}>
                  <b>{WORK_HALL_LABELS[hallId]}</b>
                  <small className={hintClass}>
                    {[
                      artworkIds === null
                        ? '전체, 새 작품도'
                        : openIds.size > 0
                          ? `${openIds.size}점`
                          : '',
                      isClosed && artworkIds !== undefined ? '관이 닫혀 있어요' : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </small>
                  <span className={pushClass}>
                    <LockSwitch
                      isOpen={artworkIds !== undefined}
                      label={`${WORK_HALL_LABELS[hallId]} 열기`}
                      onChange={isOpen => setGrant(hallId, isOpen ? null : undefined)}
                    />
                  </span>
                </header>
                {artworks.length === 0 ? (
                  <p className={hintClass}>걸린 작품이 없어요</p>
                ) : (
                  <ul className={thumbsClass}>
                    {artworks.map(({ id, title }, index) => (
                      <li key={id}>
                        <button
                          aria-label={title || `${WORK_HALL_LABELS[hallId]} ${index + 1}`}
                          aria-pressed={openIds.has(id)}
                          className={thumbClass({ isOpen: openIds.has(id) })}
                          onClick={() =>
                            setGrant(
                              hallId,
                              artworks
                                .map(artwork => artwork.id)
                                .filter(candidate => openIds.has(candidate) !== (candidate === id)),
                            )
                          }
                          type="button"
                        >
                          <WorkImage
                            alt=""
                            className={thumbImageClass}
                            loading="lazy"
                            src={buildGalleryImageUrl(id, 'wall')}
                          />
                          {openIds.has(id) ? (
                            <span aria-hidden className={markClass}>
                              <CheckIcon color="current" size={13} />
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </form>
    </Modal>
  );
};

const formClass = css({
  display: 'grid',
  gridTemplateColumns: '[21.25rem minmax(0, 1fr)]',
  width: '[min(61.25rem, calc(100vw - 2rem))]',
  height: '[min(38.75rem, calc(100dvh - 2rem))]',
  background: 'surface',
  color: 'text',
  _tabletDown: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5',
    pt: '5',
    height: '[auto]',
    maxHeight: '[calc(100dvh - 2rem)]',
    overflowY: 'auto',
  },
});

const settingsClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '5',
  p: '7',
  minHeight: '0',
  overflowY: 'auto',
  // 좁은 화면에서는 작품을 고른 뒤 누르도록 버튼을 맨 아래로 내립니다.
  _tabletDown: { display: 'contents', '& > *': { mx: '5' } },
});

const headingClass = css({ fontSize: 'xl', fontWeight: 'semibold', letterSpacing: '[-0.02em]' });

const dateClass = css({
  position: 'relative',
  width: '[fit-content]',
  color: 'muted',
  fontSize: 'sm',
  textDecoration: '[underline dotted]',
  textUnderlineOffset: '[0.25em]',
  cursor: 'pointer',
  _focusWithin: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[4px]' },
});

const dateInputClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  opacity: '0',
  cursor: 'pointer',
});

const submitClass = css({
  display: 'grid',
  gap: '2',
  mt: 'auto',
  _tabletDown: {
    '&&': { mx: '0' },
    order: '1',
    position: 'sticky',
    bottom: '0',
    zIndex: '1',
    px: '5',
    pt: '3',
    pb: '5',
    background: 'surface',
    borderTop: '[1px solid var(--colors-border)]',
  },
});

const submitButtonClass = css({ width: 'full', minHeight: '11' });

const hallsClass = css({
  display: 'grid',
  alignContent: 'start',
  gap: '5',
  minHeight: '0',
  px: '6',
  pt: '14',
  pb: '6',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  borderLeft: '[1px solid var(--colors-border)]',
  _tabletDown: {
    px: '5',
    pt: '5',
    pb: '0',
    overflowY: 'visible',
    borderLeft: 'none',
    borderTop: '[1px solid var(--colors-border)]',
  },
});

const hallClass = css({ display: 'grid', gap: '2' });

const hallHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  minHeight: '11',
  fontSize: 'sm',
  '& b': { fontWeight: 'semibold' },
});

const pushClass = css({ ml: 'auto' });

const thumbsClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(auto-fill, minmax(4rem, 1fr))]',
  gap: '2',
  listStyle: 'none',
  '& > li': { display: 'flex' },
});

const thumbClass = cva({
  base: {
    position: 'relative',
    width: 'full',
    aspectRatio: '[1]',
    overflow: 'hidden',
    borderRadius: 'lg',
    background: 'surfaceMuted',
    cursor: 'pointer',
    touchAction: 'manipulation',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
  },
  variants: {
    isOpen: {
      false: {
        '& img': { opacity: '0.32' },
        '@media (hover: hover)': { _hover: { '& img': { opacity: '0.6' } } },
      },
      true: {},
    },
  },
});

const thumbImageClass = css({
  width: 'full',
  height: 'full',
  objectFit: 'cover',
  transition: '[opacity 150ms ease]',
});

const markClass = css({
  position: 'absolute',
  right: '1',
  bottom: '1',
  width: '5',
  height: '5',
  display: 'grid',
  placeItems: 'center',
  borderRadius: 'full',
  background: 'primary',
  color: 'primaryContrast',
  '& path': { strokeWidth: '[3]' },
});
