'use server';

import { readGalleryState } from '@/entities/gallery/api/gallery-store';
import { GALLERY_PASS_COOKIE_NAME } from '@/entities/gallery/api/get-gallery-visitor';
import { findTicketByCode } from '@/entities/gallery/lib/gallery-secret';
import { buildGalleryPassCookie } from '@/features/gallery-ticket/api/gallery-pass-cookie';
import { createAttemptLimiter } from '@/features/gallery-ticket/model/attempt-limiter';
import { resolveTicketDestination } from '@/features/gallery-ticket/model/resolve-ticket-destination';
import {
  type ActionResult,
  createActionFailure,
  createActionSuccess,
} from '@/shared/lib/action/action-result';
import { cookies, headers } from '@/shared/lib/http/request-context';
import {
  getActionTranslations,
  resolveActionLocale,
} from '@/shared/lib/i18n/get-action-translations';

const MAX_CODE_LENGTH = 100;

const attemptLimiter = createAttemptLimiter();

/**
 * FormData의 문자열 값만 읽습니다.
 */
const readText = (formData: FormData, name: string) => {
  const value = formData.get(name);

  return typeof value === 'string' ? value.trim() : '';
};

/**
 * 코드를 확인하고 입장권 쿠키를 발급한 뒤, 이동할 주소를 돌려줍니다.
 *
 * 여기서 redirect()하면 브라우저가 응답을 다 받고도 가끔 이동하지 않아, 맞는 코드를 넣은 사람이
 * 잠긴 버튼 앞에 남습니다. 이동은 받는 쪽이 새 문서로 합니다.
 */
export const enterGallery = async (
  _previousState: ActionResult<string>,
  formData: FormData,
): Promise<ActionResult<string>> => {
  const locale = resolveActionLocale(readText(formData, 'locale'));
  const t = await getActionTranslations({ locale, namespace: 'Gallery' });
  const code = readText(formData, 'code');

  if (!code || code.length > MAX_CODE_LENGTH) return createActionFailure(t('ticketInvalid'));

  const requestHeaders = await headers();
  // Cloudflare는 방문자 IP를 cf-connecting-ip에 담습니다. 없으면 모두 'unknown' 하나로 묶여 남의 실패에 막힙니다.
  const visitorIp =
    requestHeaders.get('cf-connecting-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  if (attemptLimiter.isBlocked(visitorIp)) return createActionFailure(t('ticketLimited'));

  const state = await readGalleryState();
  const ticket = findTicketByCode(state?.tickets ?? [], code);
  if (!ticket) {
    attemptLimiter.recordFailure(visitorIp);
    return createActionFailure(t('ticketInvalid'));
  }

  const cookieStore = await cookies();
  cookieStore.set(buildGalleryPassCookie(cookieStore.get(GALLERY_PASS_COOKIE_NAME)?.value, ticket));

  return createActionSuccess(`/${locale}${resolveTicketDestination(ticket)}`);
};
