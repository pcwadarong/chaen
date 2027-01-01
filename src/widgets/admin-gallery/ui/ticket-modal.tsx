'use client';

import React, { type FormEvent, useRef, useState } from 'react';
import { css, cva } from 'styled-system/css';

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import {
  GALLERY_SHOWN_HALL_IDS,
  type GalleryHallId,
  isShownHall,
} from '@/entities/gallery/model/halls';
import type { GalleryState, GalleryTicketSettings } from '@/entities/gallery/model/schema';
import type { TicketFiles } from '@/features/manage-gallery/model/attach-ticket-files';
import { pickTicketChanges } from '@/features/manage-gallery/model/patch-ticket';
import type { GalleryNotice } from '@/features/manage-gallery/model/use-admin-gallery';
import { type GalleryWork, WORK_HALL_LABELS } from '@/features/manage-gallery/model/works';
import { Button } from '@/shared/ui/button/button';
import { CheckIcon } from '@/shared/ui/icons/app-icons';
import { Input } from '@/shared/ui/input/input';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { Modal } from '@/shared/ui/modal/modal';
import { listGrantedWorks } from '@/widgets/admin-gallery/model/describe-ticket';
import { DocumentsField } from '@/widgets/admin-gallery/ui/documents-field';
import { ExpiryField, type ExpiryValue } from '@/widgets/admin-gallery/ui/expiry-field';
import {
  fieldClass,
  fieldLabelClass,
  hallClass,
  hallHeadClass,
  hintClass,
  pushClass,
} from '@/widgets/admin-gallery/ui/field-styles';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type TicketModalProps = {
  initialSettings: GalleryTicketSettings;
  /** 불러오는 동안 저장하면, 옛 목록에서 고른 작품이 최신 설정을 덮습니다. */
  isLoadingLatest: boolean;
  isNew: boolean;
  isPending: boolean;
  /** 최신 내용을 불러온 횟수입니다. */
  loadCount: number;
  /** 저장하지 못했을 때의 안내입니다. 화면의 알림은 이 창에 가려집니다. */
  notice: GalleryNotice | null;
  onClose: () => void;
  /**
   * 새 코드는 `settings`를, 고친 코드는 바꾼 항목만 담은 `changes`를 씁니다.
   * `files`는 새로 고른 파일입니다. 창을 그냥 닫으면 버려지도록 저장할 때 올립니다.
   */
  onSubmit: (
    settings: GalleryTicketSettings,
    changes: Partial<GalleryTicketSettings>,
    files: TicketFiles,
  ) => void;
  state: GalleryState;
  works: readonly GalleryWork[];
};

/**
 * 새 코드를 만들거나 코드의 범위와 기한을 고치는 창입니다.
 */
export const TicketModal = ({
  initialSettings: latestSettings,
  isLoadingLatest,
  isNew,
  isPending,
  loadCount,
  notice,
  onClose,
  onSubmit,
  state,
  works,
}: TicketModalProps) => {
  // 창을 연 뒤 다른 저장으로 설정이 바뀌어도, 직접 고친 항목만 가려내도록 연 순간의 값을 씁니다.
  const latestGrants = latestSettings.grants.filter(({ artworkIds }) => artworkIds?.length !== 0);
  const [initialSettings, setInitialSettings] = useState({
    ...latestSettings,
    grants: latestGrants,
  });
  const [label, setLabel] = useState(initialSettings.label);
  const [expiry, setExpiry] = useState<ExpiryValue>(() => ({
    expiresOn: initialSettings.expiresOn,
    expiresTime: initialSettings.expiresTime,
  }));
  const [grants, setGrants] = useState(initialSettings.grants);
  const [documents, setDocuments] = useState(initialSettings.documents);
  const [files, setFiles] = useState<TicketFiles>({});
  const [appliedLoadCount, setAppliedLoadCount] = useState(loadCount);
  // 관리자가 최신 내용을 불러왔을 때만 작품 목록과 문서를 바꿉니다. 적던 이름과 기한은 남깁니다.
  if (appliedLoadCount !== loadCount) {
    setAppliedLoadCount(loadCount);
    const latestDocuments = latestSettings.documents;
    if (JSON.stringify(latestGrants) !== JSON.stringify(initialSettings.grants)) {
      setGrants(latestGrants);
    }
    if (JSON.stringify(latestDocuments) !== JSON.stringify(initialSettings.documents)) {
      setDocuments(latestDocuments);
      setFiles({});
    }
    setInitialSettings({ ...initialSettings, documents: latestDocuments, grants: latestGrants });
  }
  const labelRef = useRef<HTMLInputElement | null>(null);
  const workCount = listGrantedWorks(grants, works).length;
  // 갤러리에서 뺀 관의 허용은 저장 데이터에 남기되, 화면에 없으니 고른 것으로 치지 않습니다.
  const hasShownGrant = grants.some(({ hallId }) => isShownHall(hallId));
  const opensNothing = !hasShownGrant && !documents;
  const changes = pickTicketChanges(initialSettings, { ...expiry, documents, grants, label });
  const isDirty = Object.keys(changes).length > 0 || (!!documents && Object.keys(files).length > 0);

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
    if (isPending) return;
    if (!isDirty || window.confirm('저장하지 않은 내용이 있어요. 닫을까요?')) onClose();
  };

  /**
   * 입력한 설정을 넘깁니다.
   */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isPending || isLoadingLatest) return;
    onSubmit(
      { enabled: initialSettings.enabled, ...expiry, documents, grants, label },
      changes,
      files,
    );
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
        {/* 저장하는 동안 고친 내용은 저장되지 않으므로, 끝날 때까지 막습니다. */}
        <fieldset className={fieldsetClass} disabled={isPending}>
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
            <ExpiryField onChange={setExpiry} value={expiry} />
            <div className={submitClass}>
              {notice ? (
                <div className={noticeClass} role="alert">
                  <b>{notice.message}</b>
                  {notice.description ? <p>{notice.description}</p> : null}
                  {notice.action ? (
                    <Button
                      onClick={() => {
                        notice.action?.onSelect();
                        // 누르면 버튼이 사라지므로, 초점을 창 안에 남깁니다.
                        labelRef.current?.focus();
                      }}
                      size="sm"
                      type="button"
                    >
                      {notice.action.label}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {opensNothing ? <p className={hintClass}>작품이나 문서를 골라주세요</p> : null}
              <Button
                className={submitButtonClass}
                disabled={isPending || isLoadingLatest || opensNothing || isTicketExpired(expiry)}
                tone="primary"
                type="submit"
                variant="solid"
              >
                {isPending
                  ? '저장하는 중'
                  : isLoadingLatest
                    ? '불러오는 중'
                    : isNew
                      ? workCount > 0
                        ? `${workCount}점이 보이는 코드 만들기`
                        : '코드 만들기'
                      : '저장'}
              </Button>
            </div>
          </div>
          <div className={hallsClass}>
            <DocumentsField
              documents={documents}
              files={files}
              onChange={(nextDocuments, nextFiles) => {
                setDocuments(nextDocuments);
                setFiles(nextFiles);
              }}
            />
            {GALLERY_SHOWN_HALL_IDS.map(hallId => {
              const artworks = works.filter(work => work.hallId === hallId);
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
                        hallId === 'photo' && !isClosed && state.halls.photo.isPublic
                          ? '잠근 사진만 골라도 돼요'
                          : '',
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
                      {artworks.map(({ id, thumbSrc, title }, index) => (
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
                                  .filter(
                                    candidate => openIds.has(candidate) !== (candidate === id),
                                  ),
                              )
                            }
                            type="button"
                          >
                            <WorkImage
                              alt=""
                              className={thumbImageClass}
                              loading="lazy"
                              src={thumbSrc}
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
        </fieldset>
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

const fieldsetClass = css({ display: 'contents' });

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

const noticeClass = css({
  display: 'grid',
  justifyItems: 'start',
  gap: '2',
  p: '4',
  borderRadius: '2xl',
  background: 'surfaceMuted',
  fontSize: 'sm',
  lineHeight: 'relaxed',
  '& b': { fontWeight: 'semibold' },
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
