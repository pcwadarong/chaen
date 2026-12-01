'use client';

import React, { useState } from 'react';
import { css, cva } from 'styled-system/css';

import {
  buildGalleryImageUrl,
  type GalleryState,
  type GalleryTicket,
} from '@/entities/gallery/model/schema';
import { getTicketStatus, sortTickets } from '@/features/manage-gallery/model/ticket-status';
import { AdminTable } from '@/shared/ui/admin-table';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import { CopyIcon, RefreshIcon, SendIcon, TrashIcon } from '@/shared/ui/icons/app-icons';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { RowMenu } from '@/shared/ui/row-menu/row-menu';
import {
  describeGrants,
  formatDeadline,
  listGrantedArtworks,
} from '@/widgets/admin-gallery/model/describe-ticket';
import { hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type TicketTableProps = {
  /** 만료를 판단할 시각입니다. */
  now: number;
  onCopy: (code: string) => void;
  onDelete: (ticket: GalleryTicket) => void;
  onEdit: (id: string) => void;
  onEnabledChange: (id: string, enabled: boolean) => void;
  onReissue: (id: string) => void;
  onSend: (id: string) => void;
  pendingKeys: readonly string[];
  state: GalleryState;
  /** 기한이 지나지 않은 코드입니다. */
  tickets: readonly GalleryTicket[];
};

const THUMB_COUNT = 3;

/**
 * 입장 코드 목록입니다. 줄을 누르면 범위와 기한을 고칩니다.
 */
export const TicketTable = ({
  now,
  onCopy,
  onDelete,
  onEdit,
  onEnabledChange,
  onReissue,
  onSend,
  pendingKeys,
  state,
  tickets,
}: TicketTableProps) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  if (tickets.length === 0) {
    return <p className={hintClass}>쓸 수 있는 코드가 없어요. ‘새 코드’로 만들어주세요</p>;
  }

  return (
    <AdminTable className={frameClass} tableClassName={tableClass}>
      <thead>
        <tr>
          <th>받는 사람</th>
          <th>볼 수 있는 작품</th>
          <th>기한</th>
          <th>코드</th>
          <th>상태</th>
          <th aria-label="동작" />
        </tr>
      </thead>
      <tbody>
        {sortTickets(tickets, now).map(ticket => {
          const { code, enabled, grants, id, label } = ticket;
          const status = getTicketStatus(ticket, now);
          const isPending = pendingKeys.includes(`ticket:${id}`);
          const summary = describeGrants(grants);

          return (
            <tr
              className={rowClass({ isDimmed: status === 'off' })}
              key={id}
              onClick={() => onEdit(id)}
            >
              <td data-cell="name">
                <button
                  className={nameClass}
                  onClick={event => {
                    event.stopPropagation();
                    onEdit(id);
                  }}
                  type="button"
                >
                  {label}
                </button>
              </td>
              <td data-cell="works">
                <span className={worksClass}>
                  <span aria-hidden className={thumbsClass}>
                    {listGrantedArtworks(grants, state.artworks)
                      .slice(0, THUMB_COUNT)
                      .map(artwork => (
                        <WorkImage
                          alt=""
                          className={thumbClass}
                          key={artwork.id}
                          loading="lazy"
                          src={buildGalleryImageUrl(artwork.id, 'wall')}
                        />
                      ))}
                  </span>
                  <span className={mutedClass}>{summary || '볼 수 있는 작품 없음'}</span>
                </span>
              </td>
              <td className={expiryClass({ isSoon: status === 'expiring' })} data-cell="expiry">
                <span>{formatDeadline(ticket, now) ?? '무기한'}</span>
              </td>
              <td data-cell="code">
                <code className={codeClass}>{code}</code>
              </td>
              <td data-cell="status" onClick={event => event.stopPropagation()}>
                <LockSwitch
                  disabled={isPending}
                  isOpen={isPending ? !enabled : enabled}
                  label={`${label} 코드 열기`}
                  onChange={next => onEnabledChange(id, next)}
                />
              </td>
              <td data-cell="actions" onClick={event => event.stopPropagation()}>
                <span className={actionsClass}>
                  <IconButton label="코드 복사" onClick={() => onCopy(code)} size="sm">
                    <CopyIcon aria-hidden color="current" />
                  </IconButton>
                  <IconButton label="보내기" onClick={() => onSend(id)} size="sm">
                    <SendIcon aria-hidden color="current" />
                  </IconButton>
                  <RowMenu
                    isOpen={openMenuId === id}
                    items={[
                      {
                        icon: <RefreshIcon aria-hidden color="current" />,
                        label: '코드 다시 만들기',
                        onSelect: () => onReissue(id),
                      },
                      {
                        icon: <TrashIcon aria-hidden color="current" />,
                        isDanger: true,
                        label: '삭제',
                        onSelect: () => onDelete(ticket),
                      },
                    ]}
                    label={label}
                    onOpenChange={isOpen => setOpenMenuId(isOpen ? id : null)}
                  />
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </AdminTable>
  );
};

/** 표 안에서 여는 메뉴가 잘리지 않게, 가로로 넘치지 않는 대신 좁은 화면에서는 줄을 접습니다. */
const frameClass = css({ '&&': { overflow: 'visible' } });

const tableClass = css({
  '&& th, && td': { px: '5' },
  '&& td': { py: '3.5' },
  _desktopDown: { '&& th:nth-child(4), && td[data-cell="code"]': { display: 'none' } },
  _tabletDown: {
    '&&, & tbody': { display: 'block' },
    '& thead': { display: 'none' },
    '&&& td': { display: 'block', p: '0', borderBottomWidth: '0' },
    '&&& td[data-cell="code"], &&& td[data-cell="works"]': { display: 'none' },
    '& td[data-cell="name"]': { gridColumn: '1', gridRow: '1' },
    '& td[data-cell="expiry"]': { gridColumn: '1', gridRow: '2', fontSize: 'xs' },
    '& td[data-cell="status"]': { gridColumn: '2', gridRow: '[1 / span 2]' },
    '& td[data-cell="actions"]': { gridColumn: '3', gridRow: '[1 / span 2]' },
  },
});

const rowClass = cva({
  base: {
    fontSize: 'sm',
    cursor: 'pointer',
    _tabletDown: {
      display: 'grid',
      gridTemplateColumns: '[minmax(0, 1fr) auto auto]',
      alignItems: 'center',
      columnGap: '2',
      rowGap: '0.5',
      py: '3',
      pl: '4',
      pr: '2',
      borderBottom: '[1px solid var(--colors-surface-muted)]',
      _last: { borderBottom: 'none' },
    },
  },
  variants: {
    isDimmed: {
      false: {},
      true: {
        '& td:not([data-cell="actions"]):not([data-cell="status"]) > *': { opacity: '0.5' },
      },
    },
  },
});

const nameClass = css({
  fontWeight: 'semibold',
  textAlign: 'left',
  cursor: 'pointer',
  _hover: { textDecoration: 'underline', textUnderlineOffset: '[0.18em]' },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const worksClass = css({ display: 'flex', alignItems: 'center', gap: '4' });

const thumbsClass = css({ flex: 'none', display: 'inline-flex', _empty: { display: 'none' } });

const thumbClass = css({
  width: '[1.875rem]',
  height: '[1.875rem]',
  objectFit: 'cover',
  borderRadius: 'lg',
  border: '[2px solid var(--colors-surface)]',
  background: 'surfaceMuted',
  '& + &': { ml: '[-9px]' },
});

const mutedClass = css({ color: 'muted' });

const expiryClass = cva({
  base: { whiteSpace: 'nowrap' },
  variants: {
    isSoon: {
      false: { color: 'muted' },
      true: { color: { base: 'amber.700', _dark: 'amber.400' }, fontWeight: 'semibold' },
    },
  },
});

const codeClass = css({ fontFamily: 'mono', letterSpacing: 'wide', whiteSpace: 'nowrap' });

const actionsClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '0.5',
});
