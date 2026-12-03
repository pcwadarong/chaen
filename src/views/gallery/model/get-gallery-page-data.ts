import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import {
  canViewArtwork,
  canViewPhoto,
  getOpenHallIds,
} from '@/entities/gallery/lib/gallery-access';
import { getGalleryHallName } from '@/entities/gallery/lib/get-gallery-hall-name';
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
 * 로비에 문이 있는 관과, 방문자의 코드로 열리는지를 읽습니다.
 * 코드가 없는 사람에게 관 이름이 내려가지 않도록, 들어갈 수 없는 관은 이름을 비웁니다.
 */
export const getGalleryLobbyPageData = async (locale: string) => {
  const openHallIds = new Set(getOpenHallIds(await getGalleryVisitor()));

  return {
    halls: GALLERY_SHOWN_HALL_IDS.map(hallId => {
      const isOpen = openHallIds.has(hallId);

      return { hallId, isOpen, name: isOpen ? getGalleryHallName(hallId, locale) : null };
    }),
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
 * 방문자가 볼 수 있는 작품만 골라 관 페이지 데이터를 만듭니다. 들어갈 수 없으면 `null`입니다.
 *
 * 자리는 볼 수 없는 작품까지 모두 놓고 정합니다. 보이는 작품만으로 정하면 코드마다 자리가 달라집니다.
 */
export const getGalleryHallPageData = async (
  hallId: GalleryHallId,
  locale: string,
): Promise<{ items: GalleryRoomItem[]; name: string } | null> => {
  const visitor = await getGalleryVisitor();
  const { state } = visitor;

  if (!state || !getOpenHallIds(visitor).includes(hallId)) return null;

  const photos = hallId === 'photo' ? await listHallPhotos(state) : [];
  const artworks = state.artworks.filter(artwork => artwork.hallId === hallId);
  const items = await Promise.all<GalleryWorkItem>([
    ...photos
      .filter(({ filePath }) => canViewPhoto(visitor, filePath))
      .map(async photo => ({
        ...resolveArtworkText(photo, locale),
        aspect: await getPhotoAspect(photo.publicUrl),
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
  const name = getGalleryHallName(hallId, locale);
  if (!isPlacedHall(hallId)) return { items: items.map(item => ({ ...item, slotId: null })), name };

  const workIds = [...photos.map(({ filePath }) => filePath), ...artworks.map(({ id }) => id)];
  const placement = resolvePlacement(state, hallId, workIds);

  return {
    items: arrangeByPlacement(items, hallId, placement, ({ id }) => id).map(({ slotId, work }) => ({
      ...work,
      slotId,
    })),
    name,
  };
};
