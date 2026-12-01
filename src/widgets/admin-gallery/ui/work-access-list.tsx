'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';
import { getWorkAccess } from '@/features/manage-gallery/model/ticket-access';
import {
  getTicketStatus,
  isUsableStatus,
  sortTickets,
} from '@/features/manage-gallery/model/ticket-status';
import { WORK_HALL_LABELS } from '@/features/manage-gallery/model/works';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { hintClass } from '@/widgets/admin-gallery/ui/field-styles';

type WorkAccessListProps = {
  now: number;
  artworkId: string;
  hallId: GalleryHallId;
  onChange: (ticketId: string, isOpen: boolean) => void;
  pendingKeys: readonly string[];
  tickets: readonly GalleryTicket[];
};

/**
 * 이 작품을 볼 수 있는 코드를 정합니다. 쓸 수 없는 코드는 감춥니다.
 */
export const WorkAccessList = ({
  now,
  artworkId,
  hallId,
  onChange,
  pendingKeys,
  tickets,
}: WorkAccessListProps) => {
  const usableTickets = sortTickets(
    tickets.filter(ticket => isUsableStatus(getTicketStatus(ticket, now))),
    now,
  );

  if (usableTickets.length === 0) return <p className={hintClass}>쓸 수 있는 코드가 없어요</p>;

  return (
    <ul className={listClass}>
      {usableTickets.map(({ grants, id, label }) => {
        const access = getWorkAccess(grants, hallId, artworkId);
        const isPending = pendingKeys.includes(`access:${id}:${artworkId}`);

        return (
          <li className={itemClass} key={id}>
            <span className={nameClass}>{label}</span>
            {access === 'all' ? (
              <small className={allClass}>{WORK_HALL_LABELS[hallId]} 전체</small>
            ) : (
              <LockSwitch
                disabled={isPending}
                isOpen={isPending ? access !== 'open' : access === 'open'}
                label={`${label} 코드로 열기`}
                onChange={isOpen => onChange(id, isOpen)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};

const listClass = css({
  listStyle: 'none',
  borderRadius: 'xl',
  border: '[1px solid var(--colors-border)]',
});

const itemClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  minHeight: '[2.875rem]',
  pl: '3.5',
  pr: '3.5',
  fontSize: 'sm',
  borderBottom: '[1px solid var(--colors-border)]',
  _last: { borderBottom: 'none' },
});

const nameClass = css({ minWidth: '0', lineClamp: '1' });

const allClass = css({ flex: 'none', pr: '2', color: 'muted', fontSize: 'sm' });
