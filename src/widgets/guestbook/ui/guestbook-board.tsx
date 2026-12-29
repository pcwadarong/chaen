'use client';

import React from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { GuestbookNoteForm } from '@/features/guestbook-entry/ui/guestbook-note-form';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { useGuestbookBoard } from '@/widgets/guestbook/model/use-guestbook-board';
import { GuestbookActionModal } from '@/widgets/guestbook/ui/guestbook-action-modal';
import { GuestbookFeed } from '@/widgets/guestbook/ui/guestbook-feed';

type GuestbookBoardProps = {
  initialCursor?: string | null;
  initialItems?: GuestbookThreadItem[];
};

/**
 * 방명록 목록과 하단 고정 작성폼을 조합하는 위젯입니다.
 */
export const GuestbookBoard = ({ initialCursor, initialItems }: GuestbookBoardProps) => {
  const t = useTranslations('Guest');
  const board = useGuestbookBoard({ initialCursor, initialItems });
  const { actionModal, isAdmin, replyTarget } = board;

  return (
    <div className={boardClass}>
      <section aria-label={t('title')}>
        <GuestbookFeed
          canReply={isAdmin}
          errorMessage={board.errorMessage}
          hasMore={board.hasMore}
          isInitialLoading={board.isInitialLoading}
          isLoadingMore={board.isLoadingMore}
          items={board.items}
          onDeleteReply={actionModal.openDeleteReplyModal}
          onDelete={actionModal.openDeleteModal}
          onEditReply={actionModal.openEditReplyModal}
          onEdit={actionModal.openEditModal}
          onLoadMore={board.loadMore}
          onRevealSecretSuccess={board.applyServerThreadEntry}
          onReply={board.setReplyTarget}
          onRetry={board.retryInitialLoad}
        />
      </section>
      <GuestbookNoteForm
        className={noteClass}
        formAction={board.composeAction}
        hiddenFields={board.composeHiddenFields}
        isAdmin={isAdmin}
        isSubmitting={board.isComposePending}
        onReplyTargetReset={board.handleReplyTargetReset}
        replyTargetContent={isAdmin ? (replyTarget?.content ?? null) : null}
        submissionResult={board.composeState}
      />
      <GuestbookActionModal isOpen={board.isActionModalOpen} modal={actionModal} />
      <ToastViewport
        closeLabel={t('close')}
        items={board.toasts}
        onClose={board.handleToastClose}
      />
    </div>
  );
};

const boardClass = css({ width: 'full', display: 'grid', gap: '4' });

/* 목록과 같은 폭으로 화면 아래에 떠 있습니다. 목록이 끝나면 그 자리에 놓입니다. */
const noteClass = css({
  position: 'sticky',
  bottom: '[calc(var(--spacing-4) + env(safe-area-inset-bottom))]',
  zIndex: '1',
  border: '[1px solid var(--colors-border)]',
  '&:not(:focus-within)': { boxShadow: 'floating' },
});
