import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import React from 'react';

import { GalleryLobbyPage, getGalleryLobbyPageData } from '@/views/gallery';

export const dynamic = 'force-dynamic';

/** 저장소가 서울에 있어, 기본값인 미국에서 실행하면 호출마다 태평양을 왕복합니다. */
export const preferredRegion = 'icn1';

type GalleryRouteProps = { params: Promise<{ locale: string }> };

/** 링크를 받은 사람만 찾아오도록 검색 노출을 막습니다. */
export const generateMetadata = async ({ params }: GalleryRouteProps): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Gallery' });

  return { robots: { follow: false, index: false, noimageindex: true }, title: t('lobbyTitle') };
};

/** 갤러리 로비 페이지 엔트리입니다. */
const GalleryRoute = async ({ params }: GalleryRouteProps) => (
  <GalleryLobbyPage {...await getGalleryLobbyPageData((await params).locale)} />
);

export default GalleryRoute;
