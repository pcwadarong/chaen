'use client';

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import type { GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { submitGuestbookEntry } from '@/features/guestbook-entry/api/submit-guestbook-entry';
import { initialSubmitGuestbookEntryState } from '@/features/guestbook-entry/model/guestbook-entry-action-state';
import { useBrowseGuestbook } from '@/features/guestbook-entry/model/use-browse-guestbook';
import { useManageGuestbookEntryModal } from '@/features/guestbook-entry/model/use-manage-guestbook-entry-modal';
import type { ActionResult } from '@/shared/lib/action/action-result';
import { useAuth } from '@/shared/providers';
import type { ToastItem } from '@/shared/ui/toast/toast';

const createOptimisticId = () =>
  `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type UseGuestbookBoardOptions = {
  initialCursor?: string | null;
  initialItems?: GuestbookThreadItem[];
  /** 한 번에 가져올 글의 수입니다. */
  limit?: number;
};

/**
 * 방명록을 읽고, 쓰고, 고치고, 지우는 상태를 한데 묶습니다. 방명록 페이지와 3D 게시판이 함께 씁니다.
 *
 * @returns 글 목록과 불러오기, 작성 폼에 넘길 값, 수정·삭제 창의 상태, 알림
 */
export const useGuestbookBoard = ({
  initialCursor = null,
  initialItems = [],
  limit,
}: UseGuestbookBoardOptions = {}) => {
  const t = useTranslations('Guest');
  const locale = useLocale();
  const { isAdmin } = useAuth();
  const {
    applyServerThread,
    applyServerThreadEntry,
    errorMessage,
    hasMore,
    isInitialLoading,
    isLoadingMore,
    items,
    loadMore,
    prependLocalThread,
    removeThreadById,
    retryInitialLoad,
    updateThreadById,
  } = useBrowseGuestbook({
    initialCursor,
    initialItems,
    limit,
    locale,
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [replyTarget, setReplyTarget] = useState<GuestbookThreadItem | null>(null);
  const [composeState, composeAction, isComposePending] = useActionState(
    submitGuestbookEntry,
    initialSubmitGuestbookEntryState,
  );
  const isInitialComposeRenderRef = useRef(true);
  const lastHandledComposeStateRef = useRef<ActionResult<{ entry: unknown }> | null>(null);

  const pushToast = useCallback((message: string, tone: ToastItem['tone']) => {
    const id = createOptimisticId();
    setToasts(previous => [...previous, { id, message, tone }]);
  }, []);
  const handleReplyTargetReset = useCallback(() => {
    setReplyTarget(null);
  }, []);
  const handleToastClose = useCallback((id: string) => {
    setToasts(previous => previous.filter(item => item.id !== id));
  }, []);

  useEffect(() => {
    if (toasts.length === 0) return;

    const timers = toasts.map(item =>
      window.setTimeout(() => {
        setToasts(previous => previous.filter(toast => toast.id !== item.id));
      }, 2600),
    );

    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
    };
  }, [toasts]);

  useEffect(() => {
    if (isInitialComposeRenderRef.current) {
      isInitialComposeRenderRef.current = false;
      return;
    }
    if (lastHandledComposeStateRef.current === composeState) return;
    lastHandledComposeStateRef.current = composeState;

    if (!composeState.ok || !composeState.data) {
      if (!composeState.errorMessage) return;

      const errorText = replyTarget && isAdmin ? t('toastReplyError') : t('toastCreateError');
      pushToast(`${errorText} (${composeState.errorMessage})`, 'error');
      return;
    }

    const createdEntry = composeState.data.entry;
    if (createdEntry.parent_id) {
      updateThreadById(createdEntry.parent_id, item => ({
        ...item,
        replies: [...item.replies, createdEntry],
      }));
      pushToast(t('toastReplySuccess'), 'success');
    } else {
      prependLocalThread({
        ...createdEntry,
        replies: [],
      });
      pushToast(t('toastCreateSuccess'), 'success');
    }
    setReplyTarget(null);
  }, [composeState, isAdmin, prependLocalThread, pushToast, replyTarget, t, updateThreadById]);

  const modalText = useMemo(
    () => ({
      deleteModalTitle: t('deleteModalTitle'),
      editContentUnchanged: t('editContentUnchanged'),
      editModalTitle: t('editModalTitle'),
      requiredField: t('requiredField'),
      secretVerifyFailed: t('secretVerifyFailed'),
      toastDeleteError: t('toastDeleteError'),
      toastDeleteSuccess: t('toastDeleteSuccess'),
      toastEditError: t('toastEditError'),
      toastEditSuccess: t('toastEditSuccess'),
      toastSecretUnlockRequired: t('toastSecretUnlockRequired'),
    }),
    [t],
  );
  const composeHiddenFields = useMemo(
    () => ({
      locale,
      parentId: isAdmin && replyTarget ? replyTarget.id : null,
    }),
    [isAdmin, locale, replyTarget],
  );

  const actionModal = useManageGuestbookEntryModal({
    applyServerThread,
    applyServerThreadEntry,
    isAdmin,
    items,
    pushToast,
    removeThreadById,
    text: modalText,
    updateThreadById,
    locale,
  });

  const isActionModalOpen =
    actionModal.modalState !== null && (!actionModal.modalState.entry.is_admin_author || isAdmin);

  return {
    actionModal,
    applyServerThreadEntry,
    composeAction,
    composeHiddenFields,
    composeState,
    errorMessage,
    handleReplyTargetReset,
    handleToastClose,
    hasMore,
    isActionModalOpen,
    isAdmin,
    isComposePending,
    isInitialLoading,
    isLoadingMore,
    items,
    loadMore,
    replyTarget,
    retryInitialLoad,
    setReplyTarget,
    toasts,
  };
};
