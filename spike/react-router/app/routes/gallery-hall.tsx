import { redirect } from 'react-router';

import {
  buildGalleryHallPath,
  findGalleryHallBySlug,
  findRenamedGalleryHall,
} from '@/entities/gallery/model/halls';
import { getGalleryMetadata } from '@/views/gallery/model/get-gallery-metadata';
import {
  getGalleryCatalogPageData,
  getGalleryHallPageData,
  getGalleryLobbyPageData,
} from '@/views/gallery/model/get-gallery-page-data';
import { GalleryCatalogPage } from '@/views/gallery/ui/gallery-catalog-page';
import { GalleryHallPage } from '@/views/gallery/ui/gallery-hall-page';
import { GalleryLobbyPage } from '@/views/gallery/ui/gallery-lobby-page';

import { toMeta } from '../seo';

import type { Route } from './+types/gallery-hall';

/** 입장권 쿠키마다 볼 수 있는 작품이 달라 완성된 HTML을 저장하지 않습니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-store' });

/**
 * 관에 들어갈 수 없으면 로비를 그대로 보여줍니다.
 * 주소를 옮기지 않아야 코드 입력란이 그 자리에서 다시 쓰입니다.
 * 글로 보면 모든 종류를 한 페이지에 늘어놓고, 이 관의 작품부터 보여줍니다.
 */
export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const renamedHallId = findRenamedGalleryHall(params.hall);
  if (renamedHallId) {
    const { search } = new URL(request.url);
    throw redirect(`/${params.locale}${buildGalleryHallPath(renamedHallId)}${search}`, 301);
  }

  const hallId = findGalleryHallBySlug(params.hall);
  if (!hallId) throw new Response(null, { status: 404 });

  const meta = toMeta(await getGalleryMetadata(params));
  if (new URL(request.url).searchParams.get('reading') === '1') {
    return {
      catalog: { ...(await getGalleryCatalogPageData(params.locale)), initialHallId: hallId },
      kind: 'catalog' as const,
      meta,
    };
  }

  const hall = await getGalleryHallPageData(hallId, params.locale);

  return hall
    ? { hall: { ...hall, hallId }, kind: 'hall' as const, meta }
    : {
        kind: 'lobby' as const,
        lobby: await getGalleryLobbyPageData(params.locale),
        meta,
      };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const GalleryHallRoute = ({ loaderData }: Route.ComponentProps) => {
  if (loaderData.kind === 'catalog') return <GalleryCatalogPage {...loaderData.catalog} />;

  return loaderData.kind === 'hall' ? (
    <GalleryHallPage {...loaderData.hall} />
  ) : (
    <GalleryLobbyPage {...loaderData.lobby} />
  );
};

export default GalleryHallRoute;
