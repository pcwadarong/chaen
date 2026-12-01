'use client';

import React, { useId, useState } from 'react';
import { css, cva } from 'styled-system/css';

import type { GalleryTicket } from '@/entities/gallery/model/schema';
import { Button } from '@/shared/ui/button/button';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import { ChevronRightIcon, TrashIcon } from '@/shared/ui/icons/app-icons';
import { describeGrants, formatDeadline } from '@/widgets/admin-gallery/model/describe-ticket';

type TicketArchiveProps = {
  now: number;
  onDelete: (ticket: GalleryTicket) => void;
  onRevive: (id: string) => void;
  tickets: readonly GalleryTicket[];
};

/**
 * 기한이 지난 코드를 접어 둡니다. 쓸 수 없는 코드라 되살리기와 삭제만 있습니다.
 */
export const TicketArchive = ({ now, onDelete, onRevive, tickets }: TicketArchiveProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();

  if (tickets.length === 0) return null;

  return (
    <section aria-label="아카이브" className={sectionClass}>
      <button
        aria-controls={listId}
        aria-expanded={isOpen}
        className={toggleClass}
        onClick={() => setIsOpen(previous => !previous)}
        type="button"
      >
        <ChevronRightIcon aria-hidden className={chevronClass({ isOpen })} color="current" />
        아카이브 <small>{tickets.length}</small>
      </button>
      <ul className={listClass} hidden={!isOpen} id={listId}>
        {tickets.map(ticket => {
          const { code, grants, id, label } = ticket;

          return (
            <li className={itemClass} key={id}>
              <span className={textClass}>
                <b className={nameClass}>{label}</b>
                <span className={metaClass}>
                  {describeGrants(grants) || '볼 수 있는 작품 없음'}
                </span>
              </span>
              <code className={codeClass}>{code}</code>
              <span className={dateClass} data-date>
                {formatDeadline(ticket, now)} 만료
              </span>
              <span className={actionsClass}>
                <Button
                  aria-label={`${label} 되살리기`}
                  onClick={() => onRevive(id)}
                  size="sm"
                  tone="white"
                  variant="ghost"
                >
                  되살리기
                </Button>
                <IconButton label={`${label} 삭제`} onClick={() => onDelete(ticket)} size="sm">
                  <TrashIcon aria-hidden color="current" data-small />
                </IconButton>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const sectionClass = css({ display: 'grid', gap: '1', mt: '2' });

const toggleClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  width: '[fit-content]',
  minHeight: '11',
  color: 'muted',
  fontSize: 'sm',
  fontWeight: 'semibold',
  cursor: 'pointer',
  '@media (hover: hover)': { _hover: { color: 'text' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const chevronClass = cva({
  base: { transition: '[rotate 160ms ease-out]', _motionReduce: { transition: '[none]' } },
  variants: { isOpen: { false: {}, true: { rotate: '[90deg]' } } },
});

const listClass = css({
  listStyle: 'none',
  borderRadius: '2xl',
  border: '[1px solid var(--colors-surface-strong)]',
});

const itemClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr) auto 12rem auto]',
  alignItems: 'center',
  columnGap: '6',
  rowGap: '2',
  px: '4',
  py: '2.5',
  color: 'muted',
  fontSize: 'sm',
  borderBottom: '[1px solid var(--colors-surface-muted)]',
  _last: { borderBottom: 'none' },
  _desktopDown: {
    gridTemplateColumns: '[minmax(0, 1fr) auto auto]',
    '& > code': { display: 'none' },
  },
  _tabletDown: {
    columnGap: '2',
    pr: '2',
    gridTemplateColumns: '[minmax(0, 1fr) auto]',
    '& > [data-date]': { display: 'none' },
  },
});

const textClass = css({
  display: 'grid',
  minWidth: '0',
});

const nameClass = css({ fontWeight: 'semibold' });

const metaClass = css({ fontSize: 'xs', lineClamp: '1' });

const codeClass = css({ fontFamily: 'mono', letterSpacing: 'wide', whiteSpace: 'nowrap' });

const dateClass = css({ whiteSpace: 'nowrap' });

const actionsClass = css({ display: 'inline-flex', alignItems: 'center', gap: '1' });
