import React, { useEffect, useMemo, useState } from 'react';
import { css } from 'styled-system/css';

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import type {
  GalleryTicket,
  GalleryTicketSettings,
  SavedGalleryState,
} from '@/entities/gallery/model/schema';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import {
  createTicket,
  deleteTicket,
  reissueTicket,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import {
  attachTicketFiles,
  type TicketFiles,
} from '@/features/manage-gallery/model/attach-ticket-files';
import { patchTicket } from '@/features/manage-gallery/model/patch-ticket';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import {
  LOAD_LATEST_KEY,
  useAdminGallery,
} from '@/features/manage-gallery/model/use-admin-gallery';
import { createWorks } from '@/features/manage-gallery/model/works';
import { createActionFailure } from '@/shared/lib/action/action-result';
import { useIsHydrated } from '@/shared/lib/react/use-is-hydrated';
import { ActionButton } from '@/shared/ui/action-button/action-button';
import { PlusIcon } from '@/shared/ui/icons/app-icons';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { AdminConsolePage } from '@/widgets/admin-console';
import {
  type ExpiryValue,
  ReviveModal,
  SendModal,
  TicketArchive,
  TicketModal,
  TicketTable,
} from '@/widgets/admin-gallery';

type AdminAccessPageProps = {
  /** 서버가 화면을 만든 시각입니다. */
  initialNow: number;
  initialPhotos: PhotoFileItem[] | null;
  initialState: SavedGalleryState;
};

const DEFAULT_VALID_DAYS = 30;
const NEW_TICKET_ID = 'new';

/**
 * 누구에게 무엇을 보여줄지 코드로 정하는 페이지입니다.
 */
export const AdminAccessPage = ({
  initialNow,
  initialPhotos,
  initialState,
}: AdminAccessPageProps) => {
  const { loadCount, notice, pendingKeys, photoFiles, run, setNotice, state } = useAdminGallery(
    initialState,
    initialPhotos,
  );
  const works = useMemo(() => createWorks(state, photoFiles), [photoFiles, state]);
  const isHydrated = useIsHydrated();
  // 브라우저의 시계가 서버와 다르면 만료 여부가 갈려, 이어받는 동안은 서버의 시각으로 그립니다.
  const now = isHydrated ? Date.now() : initialNow;
  const [revivingTicketId, setRevivingTicketId] = useState<string | null>(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [sendingTicketId, setSendingTicketId] = useState<string | null>(null);
  const sendingTicket = state.tickets.find(({ id }) => id === sendingTicketId);
  const revivingTicket = state.tickets.find(({ id }) => id === revivingTicketId);
  const editingTicket = state.tickets.find(({ id }) => id === editingTicketId);
  const isEditing = editingTicketId === NEW_TICKET_ID || !!editingTicket;

  // 창이 열려 있으면 Tab이 창 안에서만 돌아, 눌러야 하는 안내는 창 안에 보여줍니다.
  const isShownInModal = isEditing && !!notice && notice.tone !== 'success';

  useEffect(() => {
    if (initialPhotos === null) setNotice('사진을 불러오지 못했어요. 새로고침해주세요', 'error');
  }, [initialPhotos, setNotice]);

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
   * 새 코드를 만들면 바로 보내기로 이어가고, 고치면 창을 닫습니다.
   */
  const submitTicket = async (
    settings: GalleryTicketSettings,
    changes: Partial<GalleryTicketSettings>,
    files: TicketFiles,
  ) => {
    /**
     * 고른 파일부터 올리고, 올린 파일이 적힌 설정으로 저장합니다.
     */
    const save = async (state: SavedGalleryState) => {
      let { documents } = settings;
      try {
        documents = await attachTicketFiles(documents, files);
      } catch (error) {
        return createActionFailure<SavedGalleryState>(
          error instanceof Error ? error.message : '파일을 올리지 못했어요',
        );
      }
      if (!editingTicket) return createTicket({ ...settings, documents });

      const hasFiles = Object.keys(files).length > 0;

      return updateTicket({
        id: editingTicket.id,
        patch: { ...changes, ...(hasFiles && { documents }) },
        revision: state.revision,
      });
    };

    let createdId: string | null = null;
    const isSaved = await run(
      'ticket-form',
      async state => {
        const result = await save(state);
        createdId = result.data?.tickets[0]?.id ?? null;

        return result;
      },
      editingTicket ? '저장했어요' : undefined,
    );
    if (!isSaved) return;

    setEditingTicketId(null);
    if (!editingTicket) setSendingTicketId(createdId);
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
      run,
      `revive:${id}`,
      id,
      () => ({ ...expiry, enabled: true }),
      '코드를 되살렸어요',
    );
    if (isRevived) setRevivingTicketId(null);
  };

  return (
    <AdminConsolePage
      action={
        <ActionButton
          icon={<PlusIcon aria-hidden color="current" />}
          onClick={() => setEditingTicketId(NEW_TICKET_ID)}
          tone="primary"
        >
          새 코드
        </ActionButton>
      }
      title="Access"
    >
      <div className={contentClass}>
        <TicketTable
          now={now}
          onCopy={code => void copy(code)}
          onDelete={confirmDeleteTicket}
          onEdit={setEditingTicketId}
          onEnabledChange={(id, enabled) =>
            void patchTicket(run, `ticket:${id}`, id, () => ({ enabled }))
          }
          onReissue={async id => {
            if (!window.confirm('이전 코드로 들어온 사람도 모두 나가게 돼요. 바꿀까요?')) return;

            const isDone = await run(`reissue:${id}`, () => reissueTicket({ id }));
            if (isDone) setSendingTicketId(id);
          }}
          onSend={setSendingTicketId}
          pendingKeys={pendingKeys}
          tickets={state.tickets.filter(ticket => !isTicketExpired(ticket, now))}
          works={works}
        />
        <TicketArchive
          now={now}
          onDelete={confirmDeleteTicket}
          onRevive={setRevivingTicketId}
          tickets={state.tickets.filter(ticket => isTicketExpired(ticket, now))}
        />
      </div>
      {isEditing ? (
        <TicketModal
          initialSettings={
            editingTicket ?? {
              documents: null,
              enabled: true,
              expiresOn: getKoreanDate(DEFAULT_VALID_DAYS),
              expiresTime: null,
              grants: [],
              label: '',
            }
          }
          isNew={!editingTicket}
          isPending={pendingKeys.includes('ticket-form')}
          isLoadingLatest={pendingKeys.includes(LOAD_LATEST_KEY)}
          key={editingTicketId}
          loadCount={loadCount}
          notice={isShownInModal ? notice : null}
          onClose={() => setEditingTicketId(null)}
          onSubmit={(settings, changes, files) => void submitTicket(settings, changes, files)}
          state={state}
          works={works}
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
        items={notice && !isShownInModal ? [notice] : []}
        onClose={() => setNotice('')}
      />
    </AdminConsolePage>
  );
};

const contentClass = css({ display: 'grid', gap: '6', minWidth: '0' });
