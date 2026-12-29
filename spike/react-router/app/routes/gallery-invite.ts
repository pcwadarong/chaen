import { readGalleryState } from '@/entities/gallery/api/gallery-store';
import { GALLERY_PASS_COOKIE_NAME } from '@/entities/gallery/api/get-gallery-visitor';
import { findTicketByCode } from '@/entities/gallery/lib/gallery-secret';
import { buildGalleryPassCookie } from '@/features/gallery-ticket/api/gallery-pass-cookie';
import { resolveTicketDestination } from '@/features/gallery-ticket/model/resolve-ticket-destination';
import { cookies } from '@/shared/lib/http/request-context';
import { serializeCookie } from '@/shared/lib/http/serialize-cookie';
import { resolveActionLocale } from '@/shared/lib/i18n/get-action-translations';

import type { Route } from './+types/gallery-invite';

/**
 * 코드가 든 링크를 입장권 쿠키로 바꾸고 코드가 없는 주소로 보냅니다.
 * Location을 상대 경로로 써서, 프록시 뒤에서 요청 host가 달라도 쿠키를 받은 host에 머뭅니다.
 */
export const loader = async ({ params }: Route.LoaderArgs) => {
  const { code, locale: requestedLocale } = params;
  const locale = resolveActionLocale(requestedLocale);
  const state = await readGalleryState();
  const ticket = findTicketByCode(state?.tickets ?? [], code);
  const response = new Response(null, {
    headers: {
      'Cache-Control': 'private, no-store',
      Location: `/${locale}${ticket ? resolveTicketDestination(ticket) : '/gallery'}`,
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
    },
    status: 303,
  });

  if (ticket) {
    const currentValue = (await cookies()).get(GALLERY_PASS_COOKIE_NAME)?.value;
    response.headers.append(
      'Set-Cookie',
      serializeCookie(buildGalleryPassCookie(currentValue, ticket)),
    );
  }

  return response;
};
