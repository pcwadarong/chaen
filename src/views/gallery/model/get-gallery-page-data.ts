import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { canViewArtwork, getOpenHallIds } from '@/entities/gallery/lib/gallery-access';
import { getGalleryHallName } from '@/entities/gallery/lib/get-gallery-hall-name';
import { resolveArtworkText } from '@/entities/gallery/lib/resolve-artwork-text';
import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { buildGalleryImageUrl, type GalleryRoomItem } from '@/entities/gallery/model/schema';

import 'server-only';

/**
 * 방문자의 코드로 열리는 관 목록을 읽습니다.
 */
export const getGalleryLobbyPageData = async (locale: string) => ({
  halls: getOpenHallIds(await getGalleryVisitor()).map(hallId => ({
    hallId,
    name: getGalleryHallName(hallId, locale),
  })),
});

/**
 * 방문자가 볼 수 있는 작품만 골라 관 페이지 데이터를 만듭니다. 들어갈 수 없으면 `null`입니다.
 */
export const getGalleryHallPageData = async (
  hallId: GalleryHallId,
  locale: string,
): Promise<{ items: GalleryRoomItem[]; name: string } | null> => {
  const visitor = await getGalleryVisitor();

  if (!visitor.state || !getOpenHallIds(visitor).includes(hallId)) return null;

  return {
    items: visitor.state.artworks
      .filter(artwork => artwork.hallId === hallId && canViewArtwork(visitor, artwork))
      .map(artwork => ({
        ...resolveArtworkText(artwork, locale),
        aspect: artwork.width / artwork.height,
        fullSrc: buildGalleryImageUrl(artwork.id, 'full'),
        id: artwork.id,
        period: artwork.period,
        thumbSrc: buildGalleryImageUrl(artwork.id, 'thumb'),
        wallSrc: buildGalleryImageUrl(artwork.id, 'wall'),
      })),
    name: getGalleryHallName(hallId, locale),
  };
};
