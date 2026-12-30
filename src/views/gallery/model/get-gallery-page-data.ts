import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import {
  canViewArtwork,
  canViewPhoto,
  type GalleryVisitor,
  getLobbyHallAccess,
  getOpenHallIds,
} from '@/entities/gallery/lib/gallery-access';
import {
  getGalleryHallName,
  getGalleryKindName,
} from '@/entities/gallery/lib/get-gallery-hall-name';
import { mergePhotos } from '@/entities/gallery/lib/merge-photos';
import {
  arrangeByPlacement,
  isPlacedHall,
  resolvePlacement,
} from '@/entities/gallery/lib/placement';
import { resolveArtworkText } from '@/entities/gallery/lib/resolve-artwork-text';
import { GALLERY_SHOWN_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  buildGalleryImageUrl,
  type GalleryRoomItem,
  type GalleryState,
} from '@/entities/gallery/model/schema';
import { getPhotoAspect } from '@/entities/hero-photo/api/get-photo-aspect';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import { buildPhotoImageUrl } from '@/entities/hero-photo/lib/build-photo-image-url';

import 'server-only';

/**
 * 로비에 문이 있는 관과, 방문자에게 그 문이 열렸는지, 코드가 없어 막혔는지, 닫혔는지를 읽습니다.
 * 로비의 아치 문 위에 모든 관의 이름을 쓰므로 들어갈 수 없는 관의 이름도 내려보냅니다.
 */
export const getGalleryLobbyPageData = async (locale: string) => {
  const visitor = await getGalleryVisitor();

  return {
    halls: GALLERY_SHOWN_HALL_IDS.map(hallId => ({
      access: getLobbyHallAccess(visitor, hallId),
      hallId,
      name: getGalleryHallName(hallId, locale),
    })),
  };
};

/** 자리를 정하기 전의 작품입니다. */
type GalleryWorkItem = Omit<GalleryRoomItem, 'slotId'>;

/**
 * 공개 저장소의 사진 목록을 읽습니다. 읽지 못하면 코드로 보는 사진만 남깁니다.
 */
const listHallPhotos = async (state: GalleryState) => {
  const files = await listPhotoFiles().catch(error => {
    console.error('[gallery] 사진 목록을 읽지 못했습니다.', error);

    return [];
  });

  return mergePhotos(files, state.photos);
};

/**
 * 방문자가 볼 수 있는 한 관의 작품을 걸린 순서대로 읽습니다. 들어갈 수 없으면 `null`입니다.
 *
 * 자리는 볼 수 없는 작품까지 모두 놓고 정합니다. 보이는 작품만으로 정하면 코드마다 자리가 달라집니다.
 */
const readHallItems = async (
  visitor: GalleryVisitor,
  hallId: GalleryHallId,
  locale: string,
): Promise<GalleryRoomItem[] | null> => {
  const { state } = visitor;

  if (!state || !getOpenHallIds(visitor).includes(hallId)) return null;

  const photos = hallId === 'photo' ? await listHallPhotos(state) : [];
  const artworks = state.artworks.filter(artwork => artwork.hallId === hallId);
  const items = await Promise.all<GalleryWorkItem>([
    ...photos
      .filter(({ filePath }) => canViewPhoto(visitor, filePath))
      .map(async photo => ({
        ...resolveArtworkText(photo, locale),
        aspect: await getPhotoAspect(photo.filePath),
        fullSrc: buildPhotoImageUrl(photo.publicUrl, 'full'),
        id: photo.filePath,
        period: photo.period,
        thumbSrc: buildPhotoImageUrl(photo.publicUrl, 'thumb'),
        wallSrc: buildPhotoImageUrl(photo.publicUrl, 'wall'),
      })),
    ...artworks
      .filter(artwork => canViewArtwork(visitor, artwork))
      .map(artwork => ({
        ...resolveArtworkText(artwork, locale),
        aspect: artwork.width / artwork.height,
        fullSrc: buildGalleryImageUrl(artwork.id, 'full'),
        id: artwork.id,
        period: artwork.period,
        thumbSrc: buildGalleryImageUrl(artwork.id, 'thumb'),
        wallSrc: buildGalleryImageUrl(artwork.id, 'wall'),
      })),
  ]);
  if (!isPlacedHall(hallId)) return items.map(item => ({ ...item, slotId: null }));

  const workIds = [...photos.map(({ filePath }) => filePath), ...artworks.map(({ id }) => id)];
  const placement = resolvePlacement(state, hallId, workIds);

  return arrangeByPlacement(items, hallId, placement, ({ id }) => id).map(({ slotId, work }) => ({
    ...work,
    slotId,
  }));
};

/**
 * 관 페이지 데이터를 만듭니다. 들어갈 수 없으면 `null`입니다.
 */
export const getGalleryHallPageData = async (
  hallId: GalleryHallId,
  locale: string,
): Promise<{ items: GalleryRoomItem[]; name: string } | null> => {
  const items = await readHallItems(await getGalleryVisitor(), hallId, locale);

  return items && { items, name: getGalleryHallName(hallId, locale) };
};

/**
 * 글로 보는 갤러리의 데이터를 만듭니다. 방문자가 볼 수 있는 작품을 종류 순서대로 담습니다.
 * 볼 수 없는 종류는 이름도 내려보내지 않아, 다른 종류가 있다는 것이 드러나지 않습니다.
 *
 * @param locale 화면 언어입니다.
 * @returns 작품이 있는 종류와, 열린 관이 하나라도 있는지입니다.
 */
export const getGalleryCatalogPageData = async (locale: string) => {
  const visitor = await getGalleryVisitor();
  const openHallIds = getOpenHallIds(visitor);
  const kinds = await Promise.all(
    openHallIds.map(async hallId => ({
      hallId,
      items: (await readHallItems(visitor, hallId, locale)) ?? [],
      name: getGalleryKindName(hallId),
    })),
  );

  return {
    hasOpenHall: openHallIds.length > 0,
    kinds: kinds.filter(({ items }) => items.length > 0),
  };
};
