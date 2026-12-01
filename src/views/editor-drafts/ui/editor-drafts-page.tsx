'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import { parseEditorError } from '@/entities/editor/model/editor-error';
import { actionButtonClass } from '@/shared/ui/action-button/action-button';
import { adminEmptyClass, AdminList } from '@/shared/ui/admin-list/admin-list';
import { ContentIcon, PlusIcon, ProjectIcon } from '@/shared/ui/icons/app-icons';
import { MenuItem, menuPanelClass } from '@/shared/ui/menu-item/menu-item';
import { Popover } from '@/shared/ui/popover/popover';
import { type ToastItem, ToastViewport } from '@/shared/ui/toast/toast';
import { DraftRow } from '@/views/editor-drafts/ui/editor-drafts-row';
import { AdminConsoleShell } from '@/widgets/admin-console';

type EditorDraftsPageProps = {
  items: EditorDraftSummary[];
  onDeleteDraft?: (
    draftId: string,
    contentType: EditorDraftSummary['contentType'],
  ) => Promise<void>;
  signOutRedirectPath?: string;
};

/**
 * 관리자 임시저장 목록을 렌더링합니다.
 */
export const EditorDraftsPage = ({
  items,
  onDeleteDraft,
  signOutRedirectPath,
}: EditorDraftsPageProps) => {
  const [draftItems, setDraftItems] = React.useState(items);
  const [pendingDraftId, setPendingDraftId] = React.useState<string | null>(null);
  const [toastItems, setToastItems] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    setDraftItems(items);
  }, [items]);

  /**
   * 삭제 성공/실패 토스트를 추가합니다.
   */
  const pushToast = React.useCallback((message: string, tone: ToastItem['tone']) => {
    setToastItems(previous => [
      ...previous,
      {
        id: `editor-drafts-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        message,
        tone,
      },
    ]);
  }, []);
  const handleToastClose = React.useCallback((id: string) => {
    setToastItems(previous => previous.filter(item => item.id !== id));
  }, []);

  /**
   * 사용자 확인 후 선택한 draft를 삭제하고, 성공하면 현재 목록에서도 제거합니다.
   */
  const handleDeleteDraft = React.useCallback(
    async (item: EditorDraftSummary) => {
      if (!onDeleteDraft) {
        return;
      }

      const confirmed = window.confirm(`"${item.title}" 임시저장을 삭제할까요?`);

      if (!confirmed) {
        return;
      }

      setPendingDraftId(item.id);

      try {
        await onDeleteDraft(item.id, item.contentType);
        setDraftItems(currentItems =>
          currentItems.filter(currentItem => currentItem.id !== item.id),
        );
        pushToast('임시저장을 삭제했습니다.', 'success');
      } catch (error) {
        const parsedError = parseEditorError(error, 'draftDeleteFailed');
        pushToast(parsedError.message, 'error');
      } finally {
        setPendingDraftId(currentDraftId => (currentDraftId === item.id ? null : currentDraftId));
      }
    },
    [onDeleteDraft, pushToast],
  );

  const content = (
    <>
      {draftItems.length > 0 ? (
        <AdminList label="임시저장">
          {draftItems.map(item => (
            <DraftRow
              isPending={pendingDraftId === item.id}
              item={item}
              key={item.id}
              onDeleteDraft={onDeleteDraft ? handleDeleteDraft : undefined}
            />
          ))}
        </AdminList>
      ) : (
        <p className={adminEmptyClass}>쓰다 만 글이 없어요</p>
      )}

      <ToastViewport items={toastItems} onClose={handleToastClose} />
    </>
  );

  if (!signOutRedirectPath) {
    return <main className={pageClass}>{content}</main>;
  }

  return (
    <AdminConsoleShell
      action={
        <Popover
          panelClassName={menuPanelClass}
          panelLabel="새로 쓸 글"
          triggerAriaLabel="새로 쓰기"
          triggerClassName={actionButtonClass({ tone: 'primary' })}
          triggerContent={
            <>
              <PlusIcon aria-hidden color="current" />
              새로 쓰기
            </>
          }
        >
          {({ closePopover }) => (
            <>
              <MenuItem
                href="/admin/articles/new"
                icon={<ContentIcon aria-hidden color="current" />}
                onClick={() => closePopover({ restoreFocus: false })}
              >
                아티클
              </MenuItem>
              <MenuItem
                href="/admin/projects/new"
                icon={<ProjectIcon aria-hidden color="current" />}
                onClick={() => closePopover({ restoreFocus: false })}
              >
                프로젝트
              </MenuItem>
            </>
          )}
        </Popover>
      }
      activeSection="drafts"
      signOutRedirectPath={signOutRedirectPath}
      title="Drafts"
    >
      <div className={pageClass}>{content}</div>
    </AdminConsoleShell>
  );
};

const pageClass = css({
  width: 'full',
  py: '0',
});
