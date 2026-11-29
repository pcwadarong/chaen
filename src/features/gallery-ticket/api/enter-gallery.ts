'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { readGalleryState } from '@/entities/gallery/api/gallery-store';
import { GALLERY_PASS_COOKIE_NAME } from '@/entities/gallery/api/get-gallery-visitor';
import { findTicketByCode } from '@/entities/gallery/lib/gallery-secret';
import { buildGalleryPassCookie } from '@/features/gallery-ticket/api/gallery-pass-cookie';
import { createAttemptLimiter } from '@/features/gallery-ticket/model/attempt-limiter';
import { resolveTicketDestination } from '@/features/gallery-ticket/model/resolve-ticket-destination';
import { type ActionResult, createActionFailure } from '@/shared/lib/action/action-result';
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
 * 코드를 확인하고 입장권 쿠키를 발급한 뒤 갤러리로 보냅니다.
 */
export const enterGallery = async (
  _previousState: ActionResult<null>,
  formData: FormData,
): Promise<ActionResult<null>> => {
  const locale = resolveActionLocale(readText(formData, 'locale'));
  const t = await getActionTranslations({ locale, namespace: 'Gallery' });
  const code = readText(formData, 'code');

  if (!code || code.length > MAX_CODE_LENGTH) return createActionFailure(t('ticketInvalid'));

  const visitorIp = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (attemptLimiter.isBlocked(visitorIp)) return createActionFailure(t('ticketLimited'));

  const state = await readGalleryState();
  const ticket = findTicketByCode(state?.tickets ?? [], code);
  if (!ticket) {
    attemptLimiter.recordFailure(visitorIp);
    return createActionFailure(t('ticketInvalid'));
  }

  const cookieStore = await cookies();
  cookieStore.set(buildGalleryPassCookie(cookieStore.get(GALLERY_PASS_COOKIE_NAME)?.value, ticket));

  redirect(`/${locale}${resolveTicketDestination(ticket)}`);
};
