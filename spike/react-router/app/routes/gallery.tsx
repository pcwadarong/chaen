import { getGalleryMetadata } from '@/views/gallery/model/get-gallery-metadata';
import {
  getGalleryCatalogPageData,
  getGalleryLobbyPageData,
} from '@/views/gallery/model/get-gallery-page-data';
import { GalleryCatalogPage } from '@/views/gallery/ui/gallery-catalog-page';
import { GalleryLobbyPage } from '@/views/gallery/ui/gallery-lobby-page';

import { toMeta } from '../seo';

import type { Route } from './+types/gallery';

/** 입장권 쿠키마다 열린 관이 달라 완성된 HTML을 저장하지 않습니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-store' });

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const meta = toMeta(await getGalleryMetadata(params));

  return new URL(request.url).searchParams.get('reading') === '1'
    ? { catalog: await getGalleryCatalogPageData(params.locale), kind: 'catalog' as const, meta }
    : { kind: 'lobby' as const, lobby: await getGalleryLobbyPageData(params.locale), meta };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

/** 갤러리의 3D 로비와, 같은 작품을 글로 보는 화면입니다. */
const GalleryRoute = ({ loaderData }: Route.ComponentProps) =>
  loaderData.kind === 'catalog' ? (
    <GalleryCatalogPage {...loaderData.catalog} />
  ) : (
    <GalleryLobbyPage {...loaderData.lobby} />
  );

export default GalleryRoute;
