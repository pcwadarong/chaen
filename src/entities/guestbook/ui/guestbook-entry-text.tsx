import React, { useContext } from 'react';
import { css, cx } from 'styled-system/css';

import type { Handwriting } from '@/entities/guestbook/lib/pick-handwriting';
import { handwritingClass, HandwritingContext } from '@/entities/guestbook/ui/note-paper';

type GuestbookEntryTextProps = {
  /** 오른쪽 위에 놓는 메뉴입니다. */
  action?: React.ReactNode;
  authorName: string;
  /** 있으면 이름이 그 홈페이지로 가는 링크가 됩니다. */
  authorUrl?: string | null;
  children: React.ReactNode;
  dateText: string;
  dateTime: string;
  /** 본문을 적을 손글씨체입니다. 없으면 기본 글꼴로 적습니다. */
  handwriting: Handwriting | null;
  /** 주인의 답글이면 초록 글씨로 적습니다. */
  isReply?: boolean;
};

/**
 * 3D 게시판의 쪽지에 적는 글 하나입니다. 말풍선 없이 이름과 날짜, 본문만 놓습니다. 방명록 페이지는 `GuestbookEntryBubble`을 씁니다.
 */
export const GuestbookEntryText = ({
  action,
  authorName,
  authorUrl,
  children,
  dateText,
  dateTime,
  handwriting,
  isReply = false,
}: GuestbookEntryTextProps) => {
  const isHandwritten = useContext(HandwritingContext);

  return (
    <div className={cx(entryClass, isReply && replyClass)}>
      <header className={metaClass}>
        {authorUrl ? (
          <a className={linkClass} href={authorUrl} rel="noreferrer noopener" target="_blank">
            {authorName}
          </a>
        ) : (
          <strong className={nameClass}>{authorName}</strong>
        )}
        <time className={dateClass} dateTime={dateTime}>
          {dateText}
        </time>
        {action ? <div className={actionClass}>{action}</div> : null}
      </header>
      <div
        className={cx(
          bodyClass,
          isHandwritten && handwriting && handwritingClass({ script: handwriting, size: 'opened' }),
        )}
      >
        {children}
      </div>
    </div>
  );
};

const entryClass = css({ display: 'grid', gap: '1', minWidth: '0' });

const replyClass = css({ color: 'primary' });

const metaClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  minWidth: '0',
  minHeight: '8',
});

const nameClass = css({ minWidth: '0', fontWeight: 'bold', overflowWrap: 'anywhere' });

const linkClass = css({
  minWidth: '0',
  fontWeight: 'bold',
  overflowWrap: 'anywhere',
  color: 'primary',
  textDecoration: 'none',
  _hover: { textDecoration: 'underline' },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
  },
});

const dateClass = css({ flexShrink: '0', color: 'muted', fontSize: 'sm' });
const actionClass = css({ ml: 'auto', mr: '-1' });
const bodyClass = css({ display: 'grid', gap: '2', minWidth: '0' });
