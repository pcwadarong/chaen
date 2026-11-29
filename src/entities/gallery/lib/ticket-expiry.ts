import type { GalleryTicket } from '@/entities/gallery/model/schema';

/** 시간을 정하지 않은 코드에는 `expiresTime`이 없을 수 있습니다. */
export type TicketExpiry = Pick<GalleryTicket, 'expiresOn'> &
  Partial<Pick<GalleryTicket, 'expiresTime'>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 코드를 쓸 수 없게 되는 한국 시각을 구합니다. 시간을 정하지 않으면 만료일이 끝나는 자정입니다.
 * 무기한이면 `null`입니다.
 */
export const getTicketExpiry = ({ expiresOn, expiresTime }: TicketExpiry): number | null => {
  if (!expiresOn) return null;

  return expiresTime
    ? Date.parse(`${expiresOn}T${expiresTime}:00+09:00`)
    : Date.parse(`${expiresOn}T00:00:00+09:00`) + DAY_MS;
};

/**
 * 기한이 지났는지 확인합니다. 꺼둔 코드인지는 보지 않습니다.
 */
export const isTicketExpired = (ticket: TicketExpiry, now = Date.now()): boolean => {
  const expiry = getTicketExpiry(ticket);

  // 읽을 수 없는 날짜는 NaN이 되므로, 열어 두지 않고 지난 것으로 봅니다.
  return expiry !== null && !(now < expiry);
};
