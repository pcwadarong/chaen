import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import React from 'react';

import { findGalleryHallBySlug } from '@/entities/gallery/model/halls';
import {
  GalleryHallPage,
  GalleryLobbyPage,
  getGalleryHallPageData,
  getGalleryLobbyPageData,
} from '@/views/gallery';

export const dynamic = 'force-dynamic';

/** 저장소가 서울에 있어, 기본값인 미국에서 실행하면 호출마다 태평양을 왕복합니다. */
export const preferredRegion = 'icn1';

type GalleryHallRouteProps = {
  params: Promise<{ hall: string; locale: string }>;
  searchParams: Promise<{ reading?: string }>;
};

/** 검색 노출을 막고, 코드가 없는 사람에게 관 이름이 보이지 않도록 공통 제목을 씁니다. */
export const generateMetadata = async ({ params }: GalleryHallRouteProps): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Gallery' });

  return {
    robots: { follow: false, index: false, noimageindex: true },
    title: t('lobbyTitle'),
  };
};

/** 갤러리 관 페이지 엔트리입니다. */
const GalleryHallRoute = async ({ params, searchParams }: GalleryHallRouteProps) => {
  const [{ hall, locale }, { reading }] = await Promise.all([params, searchParams]);

  const hallId = findGalleryHallBySlug(hall);
  if (!hallId) notFound();

  const pageData = await getGalleryHallPageData(hallId, locale);
  // redirect()는 loading.tsx 뒤에서 1초 뒤 새로고침으로 바뀌어, 입력 중이던 코드를 지웁니다.
  if (!pageData) return <GalleryLobbyPage {...await getGalleryLobbyPageData(locale)} />;

  return <GalleryHallPage {...pageData} hallId={hallId} isReading={reading === '1'} />;
};

export default GalleryHallRoute;
