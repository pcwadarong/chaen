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
import { CopyIcon, KebabIcon, SendIcon } from '@/shared/ui/icons/app-icons';
import { Popover } from '@/shared/ui/popover/popover';
import {
  describeGrants,
  formatExpiry,
  listGrantedArtworks,
} from '@/widgets/admin-gallery/model/describe-ticket';
import { hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { IconButton, iconButtonClass } from '@/widgets/admin-gallery/ui/icon-button';
import { LockSwitch } from '@/widgets/admin-gallery/ui/lock-switch';
import { MenuItem, menuPanelClass } from '@/widgets/admin-gallery/ui/menu-item';
import { WorkImage } from '@/widgets/admin-gallery/ui/work-image';

type TicketTableProps = {
  onCopy: (code: string) => void;
  onDelete: (ticket: GalleryTicket) => void;
  onEdit: (id: string) => void;
  onEnabledChange: (id: string, enabled: boolean) => void;
  onReissue: (id: string) => void;
  onSend: (id: string) => void;
  pendingKeys: readonly string[];
  state: GalleryState;
};

const THUMB_COUNT = 3;

/**
 * 입장 코드 목록입니다. 줄을 누르면 범위와 기한을 고칩니다.
 */
export const TicketTable = ({
  onCopy,
  onDelete,
  onEdit,
  onEnabledChange,
  onReissue,
  onSend,
  pendingKeys,
  state,
}: TicketTableProps) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  if (state.tickets.length === 0) {
    return <p className={hintClass}>아직 코드가 없어요. 오른쪽 위 + 로 만들어주세요</p>;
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
        {sortTickets(state.tickets).map(ticket => {
          const { code, enabled, expiresOn, grants, id, label } = ticket;
          const status = getTicketStatus(ticket);
          const isExpired =
            expiresOn !== null && getTicketStatus({ enabled: true, expiresOn }) === 'expired';
          const isPending = pendingKeys.includes(`ticket:${id}`);
          const summary = describeGrants(grants);

          return (
            <tr
              className={rowClass({ isDimmed: status === 'off' || status === 'expired' })}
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
                <span>
                  {expiresOn ? formatExpiry(expiresOn) : '무기한'}
                  {isExpired ? ' 만료' : ''}
                </span>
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
                  <Popover
                    isOpen={openMenuId === id}
                    onOpenChange={isOpen => setOpenMenuId(isOpen ? id : null)}
                    panelClassName={menuPanelClass}
                    panelLabel={`${label} 메뉴`}
                    triggerAriaLabel={`${label} 메뉴 열기`}
                    triggerClassName={iconButtonClass({ size: 'sm', tone: 'ghost' })}
                    triggerContent={<KebabIcon aria-hidden color="current" data-small size={13} />}
                  >
                    {({ closePopover }) => (
                      <>
                        <MenuItem
                          onClick={() => {
                            closePopover();
                            onReissue(id);
                          }}
                        >
                          코드 다시 만들기
                        </MenuItem>
                        <MenuItem
                          isDanger
                          onClick={() => {
                            closePopover();
                            onDelete(ticket);
                          }}
                        >
                          삭제
                        </MenuItem>
                      </>
                    )}
                  </Popover>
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
  '&& th, && td': { px: '4' },
  _desktopDown: { '&& th:nth-child(4), && td[data-cell="code"]': { display: 'none' } },
  _tabletDown: {
    '&&, & tbody': { display: 'block' },
    '& thead': { display: 'none' },
    '&&& td': { display: 'block', p: '0', borderBottomWidth: '0' },
    '&&& td[data-cell="code"]': { display: 'none' },
    '& td[data-cell="works"]': { gridColumn: '[1 / -1]', gridRow: '2' },
    '& td[data-cell="status"]': { gridColumn: '1', gridRow: '3' },
    '& td[data-cell="actions"]': { gridColumn: '2', gridRow: '3' },
    '& td[data-cell="expiry"]': { gridColumn: '2', gridRow: '1', justifySelf: 'end' },
  },
});

const rowClass = cva({
  base: {
    fontSize: 'sm',
    cursor: 'pointer',
    _tabletDown: {
      display: 'grid',
      gridTemplateColumns: '[minmax(0, 1fr) auto]',
      alignItems: 'center',
      gap: '2.5',
      p: '4',
      borderBottom: '[1px solid var(--colors-border)]',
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
