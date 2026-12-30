'use client';

import { useCallback, useEffect, useState } from 'react';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { parseEditorError } from '@/entities/editor/model/editor-error';
import type { ToastItem } from '@/shared/ui/toast/toast';

export type DeleteDraft = (
  draftId: string,
  contentType: EditorDraftSummary['contentType'],
) => Promise<void>;

/**
 * 임시저장 목록과 삭제를 관리합니다.
 * 탭을 옮겨도 지운 글이 되살아나지 않게, 목록을 그리는 곳이 아니라 화면이 들고 있습니다.
 */
export const useDraftList = (items: EditorDraftSummary[], onDeleteDraft?: DeleteDraft) => {
  const [draftItems, setDraftItems] = useState(items);
  const [pendingDraftId, setPendingDraftId] = useState<string | null>(null);
  const [toastItems, setToastItems] = useState<ToastItem[]>([]);

  useEffect(() => setDraftItems(items), [items]);

  /**
   * 삭제 결과 알림을 추가합니다.
   */
  const pushToast = useCallback((message: string, tone: ToastItem['tone']) => {
    setToastItems(previous => [
      ...previous,
      { id: `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`, message, tone },
    ]);
  }, []);

  const closeToast = useCallback((id: string) => {
    setToastItems(previous => previous.filter(item => item.id !== id));
  }, []);

  /**
   * 물어본 뒤 임시저장을 지우고, 성공하면 목록에서도 뺍니다.
   */
  const deleteDraft = useCallback(
    async (item: EditorDraftSummary) => {
      if (!onDeleteDraft || !window.confirm(`"${item.title}" 임시저장을 삭제할까요?`)) return;

      setPendingDraftId(item.id);

      try {
        await onDeleteDraft(item.id, item.contentType);
        setDraftItems(current => current.filter(({ id }) => id !== item.id));
        pushToast('임시저장을 삭제했습니다.', 'success');
      } catch (error) {
        pushToast(parseEditorError(error, 'draftDeleteFailed').message, 'error');
      } finally {
        setPendingDraftId(current => (current === item.id ? null : current));
      }
    },
    [onDeleteDraft, pushToast],
  );

  return { closeToast, deleteDraft, draftItems, pendingDraftId, toastItems };
};
