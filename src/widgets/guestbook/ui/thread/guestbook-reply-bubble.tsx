'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { pickHandwriting } from '@/entities/guestbook/lib/pick-handwriting';
import type { GuestbookEntry } from '@/entities/guestbook/model/types';
import { GuestbookEntryBubble } from '@/entities/guestbook/ui/guestbook-entry-bubble';
import { GuestbookEntryText } from '@/entities/guestbook/ui/guestbook-entry-text';
import { useManageGuestbookEntryActionMenu } from '@/features/guestbook-entry/model/use-manage-guestbook-entry-action-menu';
import { GuestbookEntryActionMenu } from '@/features/guestbook-entry/ui/guestbook-entry-action-menu';
import { useAuth } from '@/shared/providers';

type GuestbookReplyBubbleProps = {
  actionDeleteLabel: string;
  actionMenuLabel: string;
  actionMenuPanelLabel: string;
  deletedPlaceholder: string;
  actionEditLabel: string;
  entry: GuestbookEntry;
  /** 3D 쪽지에서는 말풍선 없이 글만 놓습니다. */
  isPlain?: boolean;
  dateText: string;
  onDelete: (entry: GuestbookEntry) => void;
  onEdit: (entry: GuestbookEntry) => void;
  reportLabel: string;
};

/**
 * 관리자 대댓글 버블을 렌더링합니다.
 * 우측 정렬 + primary 톤 스타일로 일반 댓글과 시각적으로 분리합니다.
 */
export const GuestbookReplyBubble = ({
  actionDeleteLabel,
  actionMenuLabel,
  actionMenuPanelLabel,
  deletedPlaceholder,
  actionEditLabel,
  entry,
  isPlain = false,
  dateText,
  onDelete,
  onEdit,
  reportLabel,
}: GuestbookReplyBubbleProps) => {
  const { isAdmin } = useAuth();
  const isDeleted = Boolean(entry.deleted_at);
  const { isOpen, longPressHandlers, setIsOpen } = useManageGuestbookEntryActionMenu({
    enabled: !isDeleted,
  });

  const action = !isDeleted ? (
    <GuestbookEntryActionMenu
      actionDeleteLabel={actionDeleteLabel}
      actionEditLabel={actionEditLabel}
      actionMenuLabel={actionMenuLabel}
      actionMenuPanelLabel={actionMenuPanelLabel}
      isOpen={isOpen}
      onDelete={isAdmin ? () => onDelete(entry) : undefined}
      onEdit={isAdmin ? () => onEdit(entry) : undefined}
      onOpenChange={setIsOpen}
      reportLabel={reportLabel}
    />
  ) : null;
  const body = (
    <>
      <p className={contentClass}>{isDeleted ? deletedPlaceholder : entry.content}</p>
    </>
  );

  return (
    <article {...longPressHandlers}>
      {isPlain ? (
        <GuestbookEntryText
          action={action}
          authorName={'chaen'}
          dateText={dateText}
          dateTime={entry.created_at}
          handwriting={pickHandwriting(entry.content)}
          isReply
        >
          {body}
        </GuestbookEntryText>
      ) : (
        <GuestbookEntryBubble
          action={action}
          actionSide="start"
          actionVerticalAlign="start"
          align="end"
          meta={{
            dateText,
            dateTime: entry.created_at,
            position: 'bottom',
          }}
          variant="reply"
        >
          {body}
        </GuestbookEntryBubble>
      )}
    </article>
  );
};

const contentClass = css({
  whiteSpace: 'pre-wrap',
  lineHeight: 'normal',
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',
});
