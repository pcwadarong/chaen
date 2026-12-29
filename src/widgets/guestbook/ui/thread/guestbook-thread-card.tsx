'use client';

import { useLocale } from 'next-intl';
import React, { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { GuestbookEntry, GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { verifyGuestbookSecretAction } from '@/features/guestbook-entry/api/verify-guestbook-secret';
import { initialVerifyGuestbookSecretState } from '@/features/guestbook-entry/model/guestbook-entry-action-state';
import { GuestbookReplyBubble } from '@/widgets/guestbook/ui/thread/guestbook-reply-bubble';
import { GuestbookThreadBubble } from '@/widgets/guestbook/ui/thread/guestbook-thread-bubble';

type GuestbookThreadCardProps = {
  actionDeleteLabel: string;
  actionEditLabel: string;
  actionMenuLabel: string;
  actionMenuPanelLabel: string;
  actionReplyLabel: string;
  canReply: boolean;
  dateText: (isoDate: string) => string;
  deletedPlaceholder: string;
  entry: GuestbookThreadItem;
  /** 3D 패널에서는 말풍선 없이 글만 놓습니다. */
  isPlain?: boolean;
  onDeleteReply: (entry: GuestbookEntry, parentEntry: GuestbookThreadItem) => void;
  onDelete: (entry: GuestbookThreadItem) => void;
  onEditReply: (entry: GuestbookEntry, parentEntry: GuestbookThreadItem) => void;
  onEdit: (entry: GuestbookThreadItem) => void;
  onRevealSecretSuccess: (entry: GuestbookEntry) => void;
  onReply: (entry: GuestbookThreadItem) => void;
  reportLabel: string;
  revealSecretPasswordLabel: string;
  revealSecretSubmitLabel: string;
  revealSecretTitle: string;
  revealLabel: string;
  secretPlaceholder: string;
};

/**
 * 방명록 스레드의 상태와 reply 목록을 조합하는 컨테이너입니다.
 * 메인 흰 버블과 관리자 답글 버블은 각각 별도 프레젠테이션 컴포넌트로 분리합니다.
 */
const GuestbookThreadCardBase = ({
  actionDeleteLabel,
  actionEditLabel,
  actionMenuLabel,
  actionMenuPanelLabel,
  actionReplyLabel,
  canReply,
  dateText,
  deletedPlaceholder,
  entry,
  isPlain = false,
  onDeleteReply,
  onDelete,
  onEditReply,
  onEdit,
  onRevealSecretSuccess,
  onReply,
  reportLabel,
  revealSecretPasswordLabel,
  revealSecretSubmitLabel,
  revealSecretTitle,
  revealLabel,
  secretPlaceholder,
}: GuestbookThreadCardProps) => {
  const locale = useLocale();
  const [isSecretPanelOpen, setIsSecretPanelOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const isSecretRevealed = !entry.is_secret || !entry.is_content_masked;
  const [verifyState, verifyAction, isSecretSubmitting] = useActionState(
    verifyGuestbookSecretAction,
    initialVerifyGuestbookSecretState,
  );
  const lastHandledVerifyStateRef = useRef(verifyState);

  useEffect(() => {
    if (!verifyState.ok || !verifyState.data) return;
    if (lastHandledVerifyStateRef.current === verifyState) return;
    lastHandledVerifyStateRef.current = verifyState;

    onRevealSecretSuccess(verifyState.data.entry);
    setPasswordInput('');
    setIsSecretPanelOpen(false);
  }, [onRevealSecretSuccess, verifyState]);

  const handleToggleSecretPanel = useCallback(() => {
    setIsSecretPanelOpen(previous => !previous);
  }, []);
  const handleDeleteReply = useCallback(
    (replyEntry: GuestbookEntry) => {
      onDeleteReply(replyEntry, entry);
    },
    [entry, onDeleteReply],
  );
  const handleEditReply = useCallback(
    (replyEntry: GuestbookEntry) => {
      onEditReply(replyEntry, entry);
    },
    [entry, onEditReply],
  );

  return (
    <article className={isPlain ? plainThreadClass : threadClass}>
      <GuestbookThreadBubble
        actionDeleteLabel={actionDeleteLabel}
        actionEditLabel={actionEditLabel}
        actionMenuLabel={actionMenuLabel}
        actionMenuPanelLabel={actionMenuPanelLabel}
        actionReplyLabel={actionReplyLabel}
        canReply={canReply}
        dateText={dateText}
        deletedPlaceholder={deletedPlaceholder}
        entry={entry}
        isPlain={isPlain}
        isSecretPanelOpen={isSecretPanelOpen}
        isSecretRevealed={isSecretRevealed}
        isSecretSubmitting={isSecretSubmitting}
        locale={locale}
        onDelete={onDelete}
        onEdit={onEdit}
        onReply={onReply}
        onRevealSecret={verifyAction}
        onToggleSecretPanel={handleToggleSecretPanel}
        passwordInput={passwordInput}
        revealLabel={revealLabel}
        revealSecretPasswordLabel={revealSecretPasswordLabel}
        revealSecretSubmitLabel={revealSecretSubmitLabel}
        revealSecretTitle={revealSecretTitle}
        reportLabel={reportLabel}
        secretError={verifyState.errorMessage}
        secretPlaceholder={secretPlaceholder}
        setPasswordInput={setPasswordInput}
      />

      {entry.replies.length > 0 ? (
        <div className={isPlain ? plainReplyStackClass : replyStackClass}>
          {entry.replies.map(reply => (
            <GuestbookReplyBubble
              actionDeleteLabel={actionDeleteLabel}
              actionMenuLabel={actionMenuLabel}
              actionMenuPanelLabel={actionMenuPanelLabel}
              deletedPlaceholder={deletedPlaceholder}
              actionEditLabel={actionEditLabel}
              dateText={dateText(reply.created_at)}
              entry={reply}
              isPlain={isPlain}
              key={reply.id}
              onDelete={handleDeleteReply}
              onEdit={handleEditReply}
              reportLabel={reportLabel}
            />
          ))}
        </div>
      ) : null}
    </article>
  );
};

GuestbookThreadCardBase.displayName = 'GuestbookThreadCard';

export const GuestbookThreadCard = React.memo(GuestbookThreadCardBase);

const threadClass = css({
  width: 'full',
  display: 'grid',
  gap: '2',
});

/* 글과 글 사이는 선 하나로 나누고, 답글은 왼쪽 선으로 들여 씁니다. */
const plainThreadClass = css({
  display: 'grid',
  gap: '3',
  py: '5',
  '& + &': { borderTop: '[1px solid var(--colors-border)]' },
});

const plainReplyStackClass = css({
  display: 'grid',
  gap: '3',
  pl: '4',
  borderLeft: '[2px solid var(--colors-border)]',
});

const replyStackClass = css({
  display: 'grid',
  gap: '2',
});
