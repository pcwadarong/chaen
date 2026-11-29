import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { readGalleryState } from '@/entities/gallery/api/gallery-store';
import { GALLERY_PASS_COOKIE_NAME } from '@/entities/gallery/api/get-gallery-visitor';
import { findTicketByCode } from '@/entities/gallery/lib/gallery-secret';
import { buildGalleryPassCookie } from '@/features/gallery-ticket/api/gallery-pass-cookie';
import { resolveTicketDestination } from '@/features/gallery-ticket/model/resolve-ticket-destination';
import { resolveActionLocale } from '@/shared/lib/i18n/get-action-translations';

type InviteRouteContext = { params: Promise<{ code: string; locale: string }> };

export const dynamic = 'force-dynamic';

/** 저장소가 서울에 있어, 기본값인 미국에서 실행하면 호출마다 태평양을 왕복합니다. */
export const preferredRegion = 'icn1';

/**
 * 코드가 든 링크를 입장권 쿠키로 바꾸고 코드가 없는 주소로 보냅니다.
 * Location을 상대 경로로 써서, 프록시 뒤에서 요청 host가 달라도 쿠키를 받은 host에 머뭅니다.
 */
export const GET = async (_request: Request, { params }: InviteRouteContext) => {
  const { code, locale: requestedLocale } = await params;
  const locale = resolveActionLocale(requestedLocale);
  const state = await readGalleryState();
  const ticket = findTicketByCode(state?.tickets ?? [], code);
  const response = new NextResponse(null, {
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
    response.cookies.set(buildGalleryPassCookie(currentValue, ticket));
  }

  return response;
};
