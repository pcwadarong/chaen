import {
  getTicketExpiry,
  isTicketExpired,
  type TicketExpiry,
} from '@/entities/gallery/lib/ticket-expiry';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

export type TicketStatus = 'active' | 'expired' | 'expiring' | 'off';

const EXPIRING_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 오늘부터 지정한 날수 뒤의 한국 날짜를 `YYYY-MM-DD`로 만듭니다.
 */
export const getKoreanDate = (daysLater: number, now = Date.now()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    new Date(now + daysLater * DAY_MS),
  );

/**
 * 만료일까지 남은 날수입니다. 만료일 당일은 0이고, 무기한이면 `null`입니다.
 */
export const getDaysLeft = (expiresOn: string | null, now = Date.now()): number | null =>
  expiresOn
    ? Math.round((Date.parse(expiresOn) - Date.parse(getKoreanDate(0, now))) / DAY_MS)
    : null;

type TicketState = Pick<GalleryTicket, 'enabled'> & TicketExpiry;

/**
 * 코드의 현재 상태를 정합니다. 꺼둔 코드는 만료 여부와 상관없이 꺼짐입니다.
 */
export const getTicketStatus = (ticket: TicketState, now = Date.now()): TicketStatus => {
  if (!ticket.enabled) return 'off';
  if (isTicketExpired(ticket, now)) return 'expired';

  const daysLeft = getDaysLeft(ticket.expiresOn, now);

  return daysLeft !== null && daysLeft <= EXPIRING_DAYS ? 'expiring' : 'active';
};

/**
 * 지금 쓸 수 있는 코드인지 확인합니다.
 */
export const isUsableStatus = (status: TicketStatus) =>
  status === 'active' || status === 'expiring';

/**
 * 무기한을 맨 뒤에 두는 정렬값입니다. 무한대끼리 빼면 NaN이 되어 유한한 값을 씁니다.
 */
const sortKey = (ticket: TicketExpiry) => getTicketExpiry(ticket) ?? Number.MAX_SAFE_INTEGER;

/**
 * 쓸 수 있는 코드를 위로, 그 안에서는 먼저 만료되는 순서로 정렬합니다.
 */
export const sortTickets = <T extends TicketState>(tickets: readonly T[], now = Date.now()): T[] =>
  [...tickets].sort((left, right) => {
    const usableOrder =
      Number(isUsableStatus(getTicketStatus(right, now))) -
      Number(isUsableStatus(getTicketStatus(left, now)));

    return usableOrder || sortKey(left) - sortKey(right);
  });
