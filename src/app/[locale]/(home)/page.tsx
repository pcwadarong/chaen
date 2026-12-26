import React from 'react';

import { getHomePageData, HomePage } from '@/views/home';

type HomeRouteProps = {
  params: Promise<{
    locale: string;
  }>;
};

/**
 * 빌드 때 사진 조회가 실패해 빈 목록이 박혀도 한 시간 안에 다시 만들어지게 합니다.
 * 갤러리에서 사진을 바꾸면 `manage-gallery-actions`가 그 자리에서 다시 만들게 합니다.
 */
export const revalidate = 3600;

export { getHomeMetadata as generateMetadata } from '@/views/home/model/get-home-metadata';

/** 홈 페이지 엔트리입니다. */
const HomeRoute = async ({ params }: HomeRouteProps) => {
  const { locale } = await params;
  const pageData = getHomePageData({ locale });

  return <HomePage {...pageData} />;
};

export default HomeRoute;
