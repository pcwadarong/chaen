import { redirect } from 'react-router';

import {
  buildGalleryHallPath,
  findGalleryHallBySlug,
  findRenamedGalleryHall,
} from '@/entities/gallery/model/halls';
import { getGalleryMetadata } from '@/views/gallery/model/get-gallery-metadata';
import {
  getGalleryHallPageData,
  getGalleryLobbyPageData,
} from '@/views/gallery/model/get-gallery-page-data';
import { GalleryHallPage } from '@/views/gallery/ui/gallery-hall-page';
import { GalleryLobbyPage } from '@/views/gallery/ui/gallery-lobby-page';

import { toMeta } from '../seo';

import type { Route } from './+types/gallery-hall';

/** 입장권 쿠키마다 볼 수 있는 작품이 달라 완성된 HTML을 저장하지 않습니다. */
export const headers = () => ({ 'Cache-Control': 'private, no-store' });

/**
 * 관에 들어갈 수 없으면 로비를 그대로 보여줍니다.
 * 주소를 옮기지 않아야 코드 입력란이 그 자리에서 다시 쓰입니다.
 */
export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const renamedHallId = findRenamedGalleryHall(params.hall);
  if (renamedHallId) {
    const { search } = new URL(request.url);
    throw redirect(`/${params.locale}${buildGalleryHallPath(renamedHallId)}${search}`, 301);
  }

  const hallId = findGalleryHallBySlug(params.hall);
  if (!hallId) throw new Response(null, { status: 404 });

  const isReading = new URL(request.url).searchParams.get('reading') === '1';
  const [hall, metadata] = await Promise.all([
    getGalleryHallPageData(hallId, params.locale),
    getGalleryMetadata(params),
  ]);
  const meta = toMeta(metadata);

  return hall
    ? { hall: { ...hall, hallId }, isReading, kind: 'hall' as const, meta }
    : {
        isReading,
        kind: 'lobby' as const,
        lobby: await getGalleryLobbyPageData(params.locale),
        meta,
      };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const GalleryHallRoute = ({ loaderData }: Route.ComponentProps) =>
  loaderData.kind === 'hall' ? (
    <GalleryHallPage {...loaderData.hall} isReading={loaderData.isReading} />
  ) : (
    <GalleryLobbyPage {...loaderData.lobby} isReading={loaderData.isReading} />
  );

export default GalleryHallRoute;
