'use client';

import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { css } from 'styled-system/css';

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import type {
  GalleryState,
  GalleryTicket,
  GalleryTicketSettings,
} from '@/entities/gallery/model/schema';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import {
  createTicket,
  deleteArtworks,
  deletePhotos,
  deleteTicket,
  moveArtworks,
  reissueTicket,
  reorderArtworks,
  savePhotos,
  setHallEnabled,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { setWorkAccess } from '@/features/manage-gallery/model/ticket-access';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { useAdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';
import { useWorkDrafts } from '@/features/manage-gallery/model/use-work-drafts';
import { useWorkUpload } from '@/features/manage-gallery/model/use-work-upload';
import {
  createWorks,
  type GalleryWork,
  getWorkLabel,
  toPhotos,
  WORK_HALL_IDS,
  WORK_HALL_LABELS,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';
import { ActionButton, actionButtonClass } from '@/shared/ui/action-button/action-button';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import {
  CloseIcon,
  EyeIcon,
  FolderMoveIcon,
  HomeIcon,
  PlusIcon,
  SelectIcon,
  TrashIcon,
  UploadIcon,
} from '@/shared/ui/icons/app-icons';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { MenuItem, menuPanelClass } from '@/shared/ui/menu-item/menu-item';
import { Popover } from '@/shared/ui/popover/popover';
import { RowMenu, type RowMenuItem } from '@/shared/ui/row-menu/row-menu';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { useDraftLeaveGuard } from '@/views/admin-gallery/model/use-draft-leave-guard';
import { useGalleryLocation } from '@/views/admin-gallery/model/use-gallery-location';
import { AdminConsoleShell } from '@/widgets/admin-console';
import {
  DropZones,
  type ExpiryValue,
  ReviveModal,
  SendModal,
  TicketArchive,
  TicketModal,
  TicketTable,
  UploadQueue,
  WorkDetail,
  WorkGrid,
  WorksBar,
} from '@/widgets/admin-gallery';

type GallerySelection = { hallId: WorkHallId | null; ids: ReadonlySet<string> };

type AdminGalleryPageProps = {
  /** 서버가 화면을 만든 시각입니다. */
  initialNow: number;
  initialPhotos: PhotoFileItem[] | null;
  initialState: GalleryState;
  signOutRedirectPath: string;
};

const DEFAULT_VALID_DAYS = 30;
const NEW_TICKET_ID = 'new';

/**
 * 작품과 사진, 입장 코드를 한자리에서 관리하는 페이지입니다.
 */
export const AdminGalleryPage = ({
  initialNow,
  initialPhotos,
  initialState,
  signOutRedirectPath,
}: AdminGalleryPageProps) => {
  const gallery = useAdminGallery(initialState, initialPhotos);
  const { arePhotosLoaded, notice, pendingKeys, photoFiles, run, setNotice, state } = gallery;
  const { closeWork, go, location, openWork } = useGalleryLocation();
  const { hallId, view, workId } = location;
  const savedWorks = useMemo(() => createWorks(state, photoFiles), [photoFiles, state]);
  const isHydrated = useIsHydrated();
  // 브라우저의 시계가 서버와 다르면 만료 여부가 갈려, 이어받는 동안은 서버의 시각으로 그립니다.
  const now = isHydrated ? Date.now() : initialNow;
  const [pendingOrder, setPendingOrder] = useState<readonly string[] | null>(null);
  const works = useMemo(
    () => (pendingOrder ? sortByIds(savedWorks, pendingOrder) : savedWorks),
    [pendingOrder, savedWorks],
  );
  const drafts = useWorkDrafts(savedWorks, gallery);
  const upload = useWorkUpload(gallery);
  useDraftLeaveGuard(drafts);
  const [selection, setSelection] = useState<GallerySelection | null>(null);
  const [revivingTicketId, setRevivingTicketId] = useState<string | null>(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [sendingTicketId, setSendingTicketId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // 미리 정해둔 관이 남아 있으면 비공개 그림이 공개 저장소로 올라갈 수 있어, 쓰고 나면 비웁니다.
  const uploadHallRef = useRef<WorkHallId | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const listScrollRef = useRef(0);

  const worksInView = hallId ? works.filter(work => work.hallId === hallId) : works;
  const openedIndex = worksInView.findIndex(({ id }) => id === workId);
  const openedWork = view === 'works' ? (worksInView[openedIndex] ?? null) : null;
  // 뒤로 가기로 다른 목록을 보게 되면, 화면에 없는 작품을 옮기거나 지우지 않도록 선택을 무시합니다.
  const selectedIds =
    selection && view === 'works' && selection.hallId === hallId ? selection.ids : null;
  const selectedWorks = worksInView.filter(({ id }) => selectedIds?.has(id));
  const managedHallId = hallId && hallId !== 'photo' ? hallId : null;
  const sendingTicket = state.tickets.find(({ id }) => id === sendingTicketId);
  const revivingTicket = state.tickets.find(({ id }) => id === revivingTicketId);
  const editingTicket = state.tickets.find(({ id }) => id === editingTicketId);
  const openedId = openedWork?.id ?? null;

  useEffect(() => {
    if (initialPhotos === null) {
      setNotice('사진을 불러오지 못했어요. 새로고침해주세요', 'error');
    }
  }, [initialPhotos, setNotice]);

  // 목록으로 돌아오면 보던 자리에서 이어 봅니다.
  useLayoutEffect(() => {
    const scroller = findScroller(contentRef.current);
    if (scroller) scroller.scrollTop = openedId ? 0 : listScrollRef.current;
  }, [openedId]);

  // 삭제되었거나 다른 관으로 옮긴 작품의 주소로 들어오면 목록을 보여줍니다.
  useEffect(() => {
    if (arePhotosLoaded && workId && !openedWork) go({ workId: null }, 'replace');
  }, [arePhotosLoaded, go, openedWork, workId]);

  useEffect(() => setSelection(null), [hallId, view]);

  /**
   * 클립보드에 복사하고 결과를 알립니다.
   */
  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('복사했어요');

      return true;
    } catch {
      setNotice('복사하지 못했어요. 글자를 직접 선택해 복사해주세요', 'error');

      return false;
    }
  };

  /**
   * 목록의 위치를 기억하고 작품을 엽니다.
   */
  const open = (id: string) => {
    listScrollRef.current = findScroller(contentRef.current)?.scrollTop ?? 0;
    openWork(id);
  };

  const { flush } = drafts;
  const close = useCallback(() => {
    void flush();
    closeWork();
  }, [closeWork, flush]);

  /**
   * 열어 둔 작품의 앞이나 뒤 작품으로 넘깁니다.
   */
  const navigate = (offset: -1 | 1) => {
    const next = worksInView[openedIndex + offset];
    if (!next) return;

    void drafts.flush();
    go({ workId: next.id }, 'replace');
  };

  /**
   * 사진의 메인 여부를 바꿉니다. 저장 직전의 상태에서 목록을 다시 만들어 앞선 저장을 되돌리지 않습니다.
   */
  const setOnHome = (ids: string[], onHome: boolean) =>
    run(
      'photo-home',
      latest =>
        savePhotos(
          toPhotos(
            createWorks(latest, photoFiles),
            Object.fromEntries(ids.map(id => [id, { onHome }])),
          ),
        ),
      onHome ? '메인에 걸었어요' : '메인에서 내렸어요',
    );

  /**
   * 바꾼 순서를 먼저 보여주고 저장합니다. 저장하지 못하면 원래 순서로 돌아갑니다.
   */
  const reorder = async (targetHallId: WorkHallId, ids: string[]) => {
    setPendingOrder(ids);
    await run('reorder', latest =>
      targetHallId === 'photo'
        ? savePhotos(toPhotos(sortByIds(createWorks(latest, photoFiles), ids)))
        : reorderArtworks({ hallId: targetHallId, ids }),
    );
    setPendingOrder(current => (current === ids ? null : current));
  };

  /**
   * 작품을 다른 관으로 옮깁니다. 이 작품만 따로 열어둔 코드가 있으면 먼저 알립니다.
   */
  const move = async (targets: readonly GalleryWork[], targetHallId: GalleryHallId) => {
    const moved = targets.filter(work => work.hallId !== targetHallId);
    if (moved.length === 0) return;

    const ids = moved.map(({ id }) => id);
    const isIndividuallyOpened = state.tickets.some(({ grants }) =>
      grants.some(
        ({ artworkIds, hallId: grantHallId }) =>
          grantHallId !== targetHallId && artworkIds?.some(id => ids.includes(id)),
      ),
    );
    if (
      isIndividuallyOpened &&
      !window.confirm('이 작품만 따로 열어둔 코드에서는 빠져요. 옮길까요?')
    ) {
      return;
    }

    // 한 관만 보는 중에 열어 둔 작품을 옮기면 목록에서 빠지므로, 옮긴 관을 따라갑니다.
    if (openedWork && hallId && ids.includes(openedWork.id)) go({ hallId: null }, 'replace');
    await run(
      'move',
      () => moveArtworks({ hallId: targetHallId, ids }),
      `${WORK_HALL_LABELS[targetHallId]}로 옮겼어요`,
    );
    endSelection(selection);
  };

  /**
   * 되돌릴 수 없으므로 물어본 뒤 작품과 사진을 지웁니다.
   */
  const remove = async (targets: readonly GalleryWork[]) => {
    const name =
      targets.length === 1 ? `"${getWorkLabel(works, targets[0])}"` : `${targets.length}점`;
    const isOnHome = targets.some(({ onHome }) => onHome);
    if (
      !window.confirm(
        `${name}${targets.length === 1 ? '을(를)' : '을'} 삭제할까요? 되돌릴 수 없어요.${isOnHome ? ' 메인에서도 사라져요.' : ''}`,
      )
    ) {
      return;
    }

    const photoIds = targets.filter(work => work.hallId === 'photo').map(({ id }) => id);
    const artworkIds = targets.filter(work => work.hallId !== 'photo').map(({ id }) => id);
    if (openedWork && targets.includes(openedWork)) {
      const next = worksInView[openedIndex + 1] ?? worksInView[openedIndex - 1];
      if (next) go({ workId: next.id }, 'replace');
      else closeWork();
    }

    const [areArtworksDeleted, arePhotosDeleted] = await Promise.all([
      artworkIds.length === 0 || run('delete', () => deleteArtworks({ ids: artworkIds })),
      photoIds.length === 0 || run('delete', () => deletePhotos({ filePaths: photoIds })),
    ]);
    // 지우지 못했으면 고치던 글이 남아 있어야 합니다.
    if (areArtworksDeleted) drafts.discard(artworkIds);
    if (arePhotosDeleted) drafts.discard(photoIds);
    if (photoIds.length > 0) await gallery.refreshPhotos();
    if (areArtworksDeleted && arePhotosDeleted) setNotice('삭제했어요');
    endSelection(selection);
  };

  /**
   * 선택 모드에서 작품을 고르거나 뺍니다. 선택 모드가 아니면 켜면서 고릅니다.
   */
  const toggleSelect = (id: string) => {
    const ids = new Set(selectedIds);
    if (!ids.delete(id)) ids.add(id);
    setSelection({ hallId, ids });
  };

  /**
   * 요청을 시작할 때의 선택만 끝냅니다. 그사이 새로 고른 선택은 남겨둡니다.
   */
  const endSelection = (started: GallerySelection | null) =>
    setSelection(current => (current === started ? null : current));

  /**
   * 올릴 관을 정하고 파일 선택 창을 엽니다.
   */
  const chooseFiles = (targetHallId: WorkHallId) => {
    uploadHallRef.current = targetHallId;
    fileInputRef.current?.click();
  };

  /**
   * 코드 설정만 바꿉니다. 저장 직전의 최신 설정에서 시작합니다.
   */
  const patchTicket = (
    key: string,
    id: string,
    getPatch: (ticket: GalleryTicket) => Partial<GalleryTicketSettings>,
    successMessage?: string,
  ) =>
    run(
      key,
      latest => {
        const ticket = latest.tickets.find(candidate => candidate.id === id);
        if (!ticket) return Promise.reject(new Error('[gallery] 코드를 찾지 못했습니다.'));

        const { enabled, expiresOn, expiresTime, grants, label } = ticket;

        return updateTicket({
          id,
          settings: { enabled, expiresOn, expiresTime, grants, label, ...getPatch(ticket) },
        });
      },
      successMessage,
    );

  /**
   * 새 코드를 만들면 바로 보내기로 이어가고, 고치면 창을 닫습니다.
   */
  const submitTicket = async (settings: GalleryTicketSettings) => {
    if (editingTicket) {
      const { id } = editingTicket;
      const isSaved = await patchTicket('ticket-form', id, () => settings, '저장했어요');
      if (isSaved) setEditingTicketId(null);

      return;
    }

    let createdId: string | null = null;
    const isCreated = await run('ticket-form', async () => {
      const result = await createTicket(settings);
      createdId = result.data?.tickets[0]?.id ?? null;

      return result;
    });
    if (!isCreated) return;

    setEditingTicketId(null);
    setSendingTicketId(createdId);
  };

  /**
   * 되돌릴 수 없으므로 물어본 뒤 코드를 지웁니다.
   */
  const confirmDeleteTicket = ({ id, label }: GalleryTicket) => {
    if (window.confirm(`"${label}" 코드를 삭제할까요? 들어와 있던 사람도 나가게 돼요.`)) {
      void run(`ticket:${id}`, () => deleteTicket({ id }), '코드를 삭제했어요');
    }
  };

  /**
   * 기한이 지난 코드를 다시 쓸 수 있게 합니다. 꺼둔 채 만료된 코드도 켭니다.
   */
  const revive = async (id: string, expiry: ExpiryValue) => {
    const isRevived = await patchTicket(
      `revive:${id}`,
      id,
      () => ({ ...expiry, enabled: true }),
      '코드를 되살렸어요',
    );
    if (isRevived) setRevivingTicketId(null);
  };

  /**
   * 작품 하나에서 할 수 있는 일입니다.
   */
  const getMenuActions = (work: GalleryWork): RowMenuItem[] => [
    ...(work.hallId === 'photo'
      ? [
          {
            icon: <HomeIcon aria-hidden color="current" />,
            label: work.onHome ? '메인에서 내리기' : '메인에 걸기',
            onSelect: () => void setOnHome([work.id], !work.onHome),
          },
        ]
      : GALLERY_HALL_IDS.filter(id => id !== work.hallId).map(id => ({
          icon: <FolderMoveIcon aria-hidden color="current" />,
          label: `${WORK_HALL_LABELS[id]}로 옮기기`,
          onSelect: () => void move([work], id),
        }))),
    {
      icon: <TrashIcon aria-hidden color="current" />,
      isDanger: true,
      label: '삭제',
      onSelect: () => void remove([work]),
    },
  ];

  const isPhotoSelection =
    selectedWorks.length > 0 && selectedWorks.every(work => work.hallId === 'photo');
  const isArtworkSelection =
    selectedWorks.length > 0 && selectedWorks.every(work => work.hallId !== 'photo');

  let action: ReactNode = null;
  if (view === 'codes') {
    action = (
      <ActionButton
        icon={<PlusIcon aria-hidden color="current" />}
        onClick={() => setEditingTicketId(NEW_TICKET_ID)}
        tone="primary"
      >
        새 코드
      </ActionButton>
    );
  } else if (selectedIds) {
    action = (
      <>
        {isPhotoSelection ? (
          <ActionButton
            icon={<HomeIcon aria-hidden color="current" />}
            onClick={() => {
              void setOnHome(
                selectedWorks.map(({ id }) => id),
                !selectedWorks.every(({ onHome }) => onHome),
              );
              setSelection(null);
            }}
          >
            {selectedWorks.every(({ onHome }) => onHome) ? '메인에서 내리기' : '메인에 걸기'}
          </ActionButton>
        ) : null}
        {isArtworkSelection ? (
          <Popover
            panelClassName={menuPanelClass}
            panelLabel="다른 관으로 옮기기"
            triggerAriaLabel="옮길 관 고르기"
            triggerClassName={actionButtonClass()}
            triggerContent={
              <>
                <FolderMoveIcon aria-hidden color="current" />
                옮기기
              </>
            }
          >
            {({ closePopover }) =>
              GALLERY_HALL_IDS.map(id => (
                <MenuItem
                  key={id}
                  onClick={() => {
                    closePopover();
                    void move(selectedWorks, id);
                  }}
                >
                  {WORK_HALL_LABELS[id]}
                </MenuItem>
              ))
            }
          </Popover>
        ) : null}
        <ActionButton
          disabled={selectedWorks.length === 0}
          icon={<TrashIcon aria-hidden color="current" />}
          onClick={() => void remove(selectedWorks)}
          tone="danger"
        >
          삭제
        </ActionButton>
        <IconButton label="선택 끝내기" onClick={() => setSelection(null)}>
          <CloseIcon aria-hidden color="current" />
        </IconButton>
      </>
    );
  } else {
    action = (
      <>
        <RowMenu
          items={[
            {
              icon: <SelectIcon aria-hidden color="current" />,
              isDisabled: worksInView.length === 0,
              label: '여러 점 선택',
              onSelect: () => setSelection({ hallId, ids: new Set() }),
            },
            {
              icon: <EyeIcon aria-hidden color="current" />,
              label: '갤러리 열어보기',
              onSelect: () => window.open('/ko/gallery', '_blank', 'noreferrer'),
            },
          ]}
          label="갤러리"
          size="md"
        />
        {hallId ? (
          <ActionButton
            icon={<UploadIcon aria-hidden color="current" />}
            onClick={() => chooseFiles(hallId)}
            tone="primary"
          >
            올리기
          </ActionButton>
        ) : (
          <Popover
            panelClassName={menuPanelClass}
            panelLabel="올릴 관"
            triggerAriaLabel="올리기"
            triggerClassName={actionButtonClass({ tone: 'primary' })}
            triggerContent={
              <>
                <UploadIcon aria-hidden color="current" />
                올리기
              </>
            }
          >
            {({ closePopover }) =>
              WORK_HALL_IDS.map(id => (
                <MenuItem
                  key={id}
                  onClick={() => {
                    closePopover({ restoreFocus: false });
                    chooseFiles(id);
                  }}
                >
                  {WORK_HALL_LABELS[id]}
                </MenuItem>
              ))
            }
          </Popover>
        )}
      </>
    );
  }

  return (
    <AdminConsoleShell
      action={openedWork ? null : action}
      activeSection="gallery"
      signOutRedirectPath={signOutRedirectPath}
      title={
        openedWork ? null : selectedIds ? (
          <span aria-live="polite">{selectedWorks.length}점 선택</span>
        ) : (
          'Gallery'
        )
      }
    >
      <div className={contentClass} ref={contentRef}>
        {openedWork ? (
          <WorkDetail
            draft={drafts.drafts[openedWork.id]}
            draftStatus={drafts.status}
            key={openedWork.id}
            now={now}
            label={getWorkLabel(works, openedWork)}
            onAccessChange={(ticketId, isOpen) => {
              const { hallId: workHallId, id } = openedWork;
              if (workHallId === 'photo') return;

              void patchTicket(`access:${ticketId}:${id}`, ticketId, ({ grants }) => ({
                grants: setWorkAccess(grants, workHallId, id, isOpen),
              }));
            }}
            onClose={close}
            onDelete={() => void remove([openedWork])}
            onEdit={text => drafts.edit(openedWork.id, text)}
            onHomeChange={onHome => {
              if (onHome !== openedWork.onHome) void setOnHome([openedWork.id], onHome);
            }}
            onMove={id => void move([openedWork], id)}
            onNavigate={navigate}
            onRetry={() => void drafts.flush()}
            pendingKeys={pendingKeys}
            position={{ index: openedIndex, total: worksInView.length }}
            state={state}
            work={openedWork}
          />
        ) : (
          <>
            <div className={barClass}>
              <Segmented
                label="갤러리 메뉴"
                onChange={next => {
                  setSelection(null);
                  go({ view: next });
                }}
                options={[
                  { label: 'Works', value: 'works' },
                  { label: 'Codes', value: 'codes' },
                ]}
                value={view}
              />
              {view === 'works' ? (
                <>
                  <WorksBar
                    countByHall={countByHall(works)}
                    hallId={hallId}
                    onChange={next => {
                      setSelection(null);
                      go({ hallId: next });
                    }}
                  />
                  {managedHallId ? (
                    <span className={hallSwitchClass}>
                      <LockSwitch
                        disabled={pendingKeys.includes('hall')}
                        isOpen={state.halls[managedHallId].enabled}
                        label={`${WORK_HALL_LABELS[managedHallId]} 관 열기`}
                        onChange={enabled =>
                          void run(
                            'hall',
                            () => setHallEnabled({ enabled, hallId: managedHallId }),
                            `${WORK_HALL_LABELS[managedHallId]} 관을 ${enabled ? '열었어요' : '닫았어요'}`,
                          )
                        }
                      />
                    </span>
                  ) : null}
                </>
              ) : null}
            </div>
            {view === 'codes' ? (
              <>
                <TicketTable
                  now={now}
                  onCopy={code => void copy(code)}
                  onDelete={confirmDeleteTicket}
                  onEdit={setEditingTicketId}
                  onEnabledChange={(id, enabled) =>
                    void patchTicket(`ticket:${id}`, id, () => ({ enabled }))
                  }
                  onReissue={async id => {
                    if (!window.confirm('이전 코드로 들어온 사람도 모두 나가게 돼요. 바꿀까요?'))
                      return;

                    const isDone = await run(`reissue:${id}`, () => reissueTicket({ id }));
                    if (isDone) setSendingTicketId(id);
                  }}
                  onSend={setSendingTicketId}
                  pendingKeys={pendingKeys}
                  state={state}
                  tickets={state.tickets.filter(ticket => !isTicketExpired(ticket, now))}
                />
                <TicketArchive
                  now={now}
                  onDelete={confirmDeleteTicket}
                  onRevive={setRevivingTicketId}
                  tickets={state.tickets.filter(ticket => isTicketExpired(ticket, now))}
                />
              </>
            ) : (
              <DropZones hallIds={hallId ? [hallId] : WORK_HALL_IDS} onFiles={upload.add}>
                <UploadQueue
                  onDismissFailed={upload.dismissFailed}
                  onRetryFailed={upload.retryFailed}
                  queue={upload.queue}
                />
                {worksInView.length === 0 ? (
                  <p className={emptyClass}>그림을 여기로 끌어다 놓으면 올라가요</p>
                ) : (
                  <WorkGrid
                    getMenuActions={getMenuActions}
                    hallId={hallId}
                    onOpen={open}
                    onReorder={(id, ids) => void reorder(id, ids)}
                    onToggleSelect={toggleSelect}
                    selectedIds={selectedIds}
                    works={works}
                    worksInView={worksInView}
                  />
                )}
              </DropZones>
            )}
          </>
        )}
      </div>
      <input
        accept="image/*"
        aria-hidden
        hidden
        multiple
        onChange={event => {
          const targetHallId = uploadHallRef.current ?? hallId;
          uploadHallRef.current = null;
          if (targetHallId) upload.add([...(event.target.files ?? [])], targetHallId);
          event.target.value = '';
        }}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />
      {editingTicketId === NEW_TICKET_ID || editingTicket ? (
        <TicketModal
          initialSettings={
            editingTicket ?? {
              enabled: true,
              expiresOn: getKoreanDate(DEFAULT_VALID_DAYS),
              expiresTime: null,
              grants: [],
              label: '',
            }
          }
          isNew={!editingTicket}
          isPending={pendingKeys.includes('ticket-form')}
          key={editingTicketId}
          onClose={() => setEditingTicketId(null)}
          onSubmit={settings => void submitTicket(settings)}
          state={state}
        />
      ) : null}
      {revivingTicket ? (
        <ReviveModal
          isPending={pendingKeys.includes(`revive:${revivingTicket.id}`)}
          key={revivingTicket.id}
          onClose={() => setRevivingTicketId(null)}
          onSubmit={expiry => void revive(revivingTicket.id, expiry)}
          ticket={revivingTicket}
        />
      ) : null}
      {sendingTicket ? (
        <SendModal
          key={sendingTicket.code}
          onClose={() => setSendingTicketId(null)}
          onCopy={copy}
          ticket={sendingTicket}
        />
      ) : null}
      <ToastViewport
        closeLabel="알림 닫기"
        items={
          notice ? [{ id: String(notice.id), message: notice.message, tone: notice.tone }] : []
        }
        onClose={() => setNotice('')}
      />
    </AdminConsoleShell>
  );
};

/**
 * 실제로 스크롤되는 조상을 찾습니다. 넓은 화면은 작업 영역이, 좁은 화면은 그 바깥이 스크롤됩니다.
 */
const findScroller = (element: HTMLElement | null): Element | null => {
  for (let current = element?.parentElement; current; current = current.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(current).overflowY)) return current;
  }

  return document.scrollingElement;
};

/**
 * 주어진 순서대로 정렬합니다. 순서에 없는 작품은 제자리에 둡니다.
 */
const sortByIds = (works: readonly GalleryWork[], ids: readonly string[]): GalleryWork[] => {
  const workById = new Map(works.map(work => [work.id, work]));
  const ordered = ids.flatMap(id => workById.get(id) ?? []);
  const orderedIds = new Set(ordered.map(({ id }) => id));
  let next = 0;

  return works.map(work => (orderedIds.has(work.id) ? (ordered[next++] ?? work) : work));
};

/**
 * 관마다 작품 수를 셉니다.
 */
const countByHall = (works: readonly GalleryWork[]): Record<WorkHallId, number> => {
  const counts: Record<WorkHallId, number> = {
    commission: 0,
    illustration: 0,
    photo: 0,
    portfolio: 0,
  };
  works.forEach(work => {
    counts[work.hallId] += 1;
  });

  return counts;
};

const contentClass = css({ display: 'grid', gap: '6', minWidth: '0' });

const barClass = css({
  display: 'flex',
  alignItems: 'center',
  columnGap: '8',
  minHeight: '11',
  minWidth: '0',
  _tabletDown: { flexWrap: 'wrap' },
});

const hallSwitchClass = css({ ml: 'auto' });

const emptyClass = css({
  display: 'grid',
  placeItems: 'center',
  minHeight: '64',
  borderRadius: '2xl',
  color: 'muted',
  fontSize: 'sm',
});
