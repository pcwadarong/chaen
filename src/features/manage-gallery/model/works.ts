import { mergePhotos } from '@/entities/gallery/lib/merge-photos';
import {
  arrangeByPlacement,
  isPlacedHall,
  resolvePlacement,
} from '@/entities/gallery/lib/placement';
import { GALLERY_SHOWN_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  buildGalleryImageUrl,
  type GalleryArtworkText,
  type GalleryPhoto,
  type GalleryPlacement,
  type GalleryState,
} from '@/entities/gallery/model/schema';
import { buildPhotoImageUrl } from '@/entities/hero-photo/lib/build-photo-image-url';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';

export type WorkHallId = GalleryHallId;

/** 관리자 화면에 보이는 관입니다. 뺀 관의 작품은 설정에 남지만 화면에는 나오지 않습니다. */
export const WORK_HALL_IDS: readonly WorkHallId[] = GALLERY_SHOWN_HALL_IDS;

/** 관리자 화면에서 쓰는 관 이름입니다. */
export const WORK_HALL_LABELS: Record<WorkHallId, string> = {
  commission: 'Commercial',
  illustration: 'Illustration',
  photo: 'Photography',
  portfolio: 'Office',
};

/** 그림과 사진을 같은 화면에서 다루기 위한 모양입니다. */
export type GalleryWork = GalleryArtworkText & {
  fullSrc: string;
  hallId: WorkHallId;
  id: string;
  /** 공개 저장소에 있는 사진입니다. 작품 파일은 모두 비공개라, 코드로만 보는 사진은 작품입니다. */
  isPublicFile: boolean;
  /** 예전 홈에 걸던 표시입니다. 지금은 쓰지 않지만, 저장된 값을 바꾸지 않도록 그대로 돌려보냅니다. */
  onHome: boolean;
  /** 걸린 자리입니다. 벽에 걸지 않았거나 자리가 없는 관이면 `null`입니다. */
  slotId: string | null;
  thumbSrc: string;
};

/**
 * 사진과 그림을 관 순서대로 이어 붙입니다.
 */
export const createWorks = (state: GalleryState, photoFiles: PhotoFileItem[]): GalleryWork[] => {
  const photos = mergePhotos(photoFiles, state.photos).map(
    ({ description, filePath, onHome, period, publicUrl, title, translations }): GalleryWork => ({
      description,
      fullSrc: buildPhotoImageUrl(publicUrl, 'full'),
      hallId: 'photo',
      id: filePath,
      isPublicFile: true,
      onHome,
      period,
      slotId: null,
      thumbSrc: buildPhotoImageUrl(publicUrl, 'thumb'),
      title,
      translations,
    }),
  );

  return WORK_HALL_IDS.flatMap(hallId => {
    const artworks = state.artworks
      .filter(artwork => artwork.hallId === hallId)
      .map(
        ({ description, id, period, title, translations }): GalleryWork => ({
          description,
          fullSrc: buildGalleryImageUrl(id, 'full'),
          hallId,
          id,
          isPublicFile: false,
          onHome: false,
          period,
          slotId: null,
          thumbSrc: buildGalleryImageUrl(id, 'wall'),
          title,
          translations,
        }),
      );

    const works = hallId === 'photo' ? [...photos, ...artworks] : artworks;
    if (!isPlacedHall(hallId)) return works;

    const placement = resolvePlacement(
      state,
      hallId,
      works.map(({ id }) => id),
    );

    return arrangeByPlacement(works, hallId, placement, ({ id }) => id).map(({ slotId, work }) => ({
      ...work,
      slotId,
    }));
  });
};

/**
 * 이름이 없는 작품은 관과 순서로 부릅니다.
 */
export const getWorkLabel = (works: readonly GalleryWork[], work: GalleryWork): string => {
  if (work.title) return work.title;

  const index = works
    .filter(({ hallId }) => hallId === work.hallId)
    .findIndex(({ id }) => id === work.id);

  return `${WORK_HALL_LABELS[work.hallId]} ${index + 1}`;
};

/**
 * 작품에서 저장할 설명만 꺼냅니다.
 */
export const toWorkText = ({
  description,
  period,
  title,
  translations,
}: GalleryArtworkText): GalleryArtworkText => ({ description, period, title, translations });

/**
 * 화면의 사진 순서와 설명을 저장할 형태로 바꿉니다.
 */
export const toPhotos = (
  works: readonly GalleryWork[],
  patchById: Readonly<Record<string, Partial<Omit<GalleryPhoto, 'filePath'>>>> = {},
): GalleryPhoto[] =>
  works
    .filter(({ isPublicFile }) => isPublicFile)
    .map(work => ({
      ...toWorkText(work),
      filePath: work.id,
      onHome: work.onHome,
      ...patchById[work.id],
    }));

/**
 * 화면의 작품에서 관의 자리를 다시 모읍니다.
 */
export const toPlacement = (works: readonly GalleryWork[], hallId: WorkHallId): GalleryPlacement =>
  Object.fromEntries(
    works.flatMap(work => (work.hallId === hallId && work.slotId ? [[work.slotId, work.id]] : [])),
  );
