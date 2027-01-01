import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { isTicketExpired, type TicketExpiry } from '@/entities/gallery/lib/ticket-expiry';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

/** 헷갈리는 글자(0, O, 1, I, L)를 뺀 코드용 글자입니다. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_GROUP_LENGTH = 5;
const MAX_PASSES = 10;
const PASS_SEPARATOR = '~';

/** 입장권 쿠키의 유효 기간(초)입니다. 코드 만료일이 더 빠르면 만료일이 우선합니다. */
export const GALLERY_PASS_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/**
 * 추측할 수 없는 URL-safe 무작위 문자열을 만듭니다.
 */
export const createGallerySecret = () => randomBytes(32).toString('base64url');

/**
 * `ABCDE-FGHJK` 형태의 무작위 코드를 만듭니다. 31글자 중 10자리라 약 2^49가지입니다.
 */
export const createTicketCode = () => {
  const createGroup = () =>
    Array.from({ length: CODE_GROUP_LENGTH }, () =>
      CODE_ALPHABET.charAt(randomInt(CODE_ALPHABET.length)),
    ).join('');

  return `${createGroup()}-${createGroup()}`;
};

/**
 * 길이가 달라도 같은 시간에 비교하도록 해시끼리 비교합니다.
 */
const isSameSecret = (left: string, right: string) => {
  const digest = (value: string) => createHash('sha256').update(value).digest();

  return timingSafeEqual(digest(left), digest(right));
};

/**
 * 붙여넣기에서 흔히 생기는 공백, 하이픈, 대소문자 차이를 없앱니다.
 */
const normalizeCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');

/**
 * 코드가 켜져 있고 기한이 지나지 않았는지 확인합니다.
 */
export const isTicketUsable = (
  ticket: Pick<GalleryTicket, 'enabled'> & TicketExpiry,
  now = Date.now(),
) => ticket.enabled && !isTicketExpired(ticket, now);

/**
 * 입력한 코드와 일치하는 사용 가능한 코드를 찾습니다.
 */
export const findTicketByCode = (
  tickets: GalleryTicket[],
  code: string,
  now = Date.now(),
): GalleryTicket | null =>
  tickets.find(
    ticket =>
      isTicketUsable(ticket, now) && isSameSecret(normalizeCode(ticket.code), normalizeCode(code)),
  ) ?? null;

/**
 * 코드와 만료 시각에 묶인 서명을 만듭니다.
 */
const signPass = (ticketId: string, expiresAt: number, passSecret: string) =>
  createHmac('sha256', passSecret).update(`${ticketId}.${expiresAt}`).digest('base64url');

/**
 * 기존 입장권을 유지하면서 새 코드를 더한 쿠키 값을 만듭니다.
 */
export const addGalleryPass = (
  cookieValue: string | undefined,
  { id, passSecret }: Pick<GalleryTicket, 'id' | 'passSecret'>,
  now = Date.now(),
) => {
  const expiresAt = now + GALLERY_PASS_MAX_AGE_SECONDS * 1000;
  const otherPasses = (cookieValue?.split(PASS_SEPARATOR) ?? []).filter(
    pass => pass && !pass.startsWith(`${id}.`),
  );

  return [`${id}.${expiresAt}.${signPass(id, expiresAt, passSecret)}`, ...otherPasses]
    .slice(0, MAX_PASSES)
    .join(PASS_SEPARATOR);
};

/**
 * 쿠키에 담긴 입장권 중 지금도 유효한 것만 돌려줍니다. 가장 나중에 연 코드가 맨 앞입니다.
 * 코드의 `passSecret`을 바꾸면 그 코드로 들어온 방문자가 한꺼번에 나갑니다.
 */
export const readHeldTickets = (
  cookieValue: string | undefined,
  tickets: GalleryTicket[],
  now = Date.now(),
): GalleryTicket[] => {
  const passes = (cookieValue?.split(PASS_SEPARATOR) ?? []).slice(0, MAX_PASSES);

  return passes.flatMap(pass => {
    const [ticketId = '', expiresAtText = '', signature = ''] = pass.split('.');
    const expiresAt = Number(expiresAtText);
    const ticket = tickets.find(candidate => candidate.id === ticketId);

    return ticket &&
      isTicketUsable(ticket, now) &&
      Number.isSafeInteger(expiresAt) &&
      expiresAt > now &&
      isSameSecret(signature, signPass(ticketId, expiresAt, ticket.passSecret))
      ? [ticket]
      : [];
  });
};
