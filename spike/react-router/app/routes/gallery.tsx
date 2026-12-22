import { generateMetadata } from '@/app/[locale]/gallery/page';
import { getGalleryLobbyPageData } from '@/views/gallery/model/get-gallery-page-data';
import { GalleryLobbyPage } from '@/views/gallery/ui/gallery-lobby-page';

import { toMeta } from '../seo';

import type { Route } from './+types/gallery';

/** 입장권 쿠키마다 열린 관이 달라 완성된 HTML을 저장하지 않습니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-store' });

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const [pageData, metadata] = await Promise.all([
    getGalleryLobbyPageData(params.locale),
    generateMetadata({ params: Promise.resolve(params) }),
  ]);

  return {
    isReading: new URL(request.url).searchParams.get('reading') === '1',
    meta: toMeta(metadata),
    pageData,
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

/** 갤러리 로비입니다(src/app/[locale]/gallery/page.tsx와 같습니다). */
const GalleryRoute = ({ loaderData: { isReading, pageData } }: Route.ComponentProps) => (
  <GalleryLobbyPage {...pageData} isReading={isReading} />
);

export default GalleryRoute;
