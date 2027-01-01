import React, { useContext } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { pickHandwriting } from '@/entities/guestbook/lib/pick-handwriting';
import type { GuestbookThreadItem } from '@/entities/guestbook/model/types';
import {
  handwritingClass,
  HandwritingContext,
  NotePaper,
} from '@/entities/guestbook/ui/note-paper';
import { LockIcon } from '@/shared/ui/icons/app-icons';

type PinnedNoteProps = {
  entry: GuestbookThreadItem;
  onOpen: (id: string) => void;
};

/** 게시판에 꽂힌 쪽지입니다. 긴 글은 줄여 보여 주고, 누르면 크게 봅니다. */
export const PinnedNote = ({ entry, onOpen }: PinnedNoteProps) => {
  const t = useTranslations('Guest');
  const isHandwritten = useContext(HandwritingContext);
  /** 글자가 모두 있는 손글씨체로 적고, 그런 글씨체가 없으면 기본 글꼴로 적습니다. */
  const writing = (text: string, size: 'pinned' | 'small' = 'pinned') => {
    const script = isHandwritten ? pickHandwriting(text) : null;

    return script ? handwritingClass({ script, size }) : plainClass;
  };
  const isLocked = entry.is_secret && Boolean(entry.is_content_masked);
  const text = entry.deleted_at
    ? t('deletedPlaceholder')
    : isLocked
      ? t('secretNote')
      : entry.content;
  const reply = entry.replies.at(-1);

  return (
    <button
      aria-haspopup="dialog"
      className={noteClass}
      onClick={() => onOpen(entry.id)}
      type="button"
    >
      <NotePaper className={paperClass} id={entry.id}>
        {entry.is_secret ? <LockIcon aria-hidden color="muted" size="md" /> : null}
        <span
          className={cx(textClass, writing(text), (isLocked || entry.deleted_at) && mutedClass)}
        >
          {text}
        </span>
        {reply ? (
          <span className={cx(replyClass, writing(reply.content, 'small'))}>
            <span aria-hidden="true">↳ </span>
            {reply.content}
          </span>
        ) : null}
        <span className={cx(nameClass, writing(entry.author_name, 'small'))}>
          {entry.author_name}
        </span>
      </NotePaper>
    </button>
  );
};

const noteClass = css({
  display: 'flex',
  minWidth: '0',
  minHeight: '0',
  textAlign: 'left',
  cursor: 'pointer',
  transition: '[rotate 160ms ease-out, translate 160ms ease-out]',
  // 손으로 꽂은 것처럼 조금씩 기울입니다.
  'li:nth-child(4n + 1) > &': { rotate: '[-2.2deg]' },
  'li:nth-child(4n + 2) > &': { rotate: '[1.7deg]' },
  'li:nth-child(4n + 3) > &': { rotate: '[-1.1deg]' },
  'li:nth-child(4n) > &': { rotate: '[2.3deg]' },
  '@media (hover: hover)': { '&&:hover': { rotate: '[0deg]', translate: '[0 -0.2rem]' } },
  _focusVisible: { outline: '[3px solid white]', outlineOffset: '[3px]' },
  _motionReduce: { transition: '[none]' },
});

const paperClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1',
  width: 'full',
  minWidth: '0',
  px: { base: '3', md: '4' },
  pt: '5',
  pb: '3',
});

const plainClass = css({ fontSize: { base: 'sm', md: 'lg' }, lineHeight: 'normal' });
const mutedClass = css({ color: 'muted' });

const textClass = css({
  lineClamp: '3',
  '@media (max-height: 479px)': { lineClamp: '2' },
  '@media (min-height: 45rem)': { lineClamp: '4' },
  '@media (min-height: 50rem)': { lineClamp: '5' },
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-line',
});

const replyClass = css({
  color: 'primary',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const nameClass = css({
  mt: 'auto',
  color: 'muted',
  textAlign: 'right',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  flexShrink: '0',
});
