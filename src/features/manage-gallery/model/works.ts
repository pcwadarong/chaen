import { mergePhotos } from '@/entities/gallery/lib/merge-photos';
import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import {
  buildGalleryImageUrl,
  type GalleryArtworkText,
  type GalleryPhoto,
  type GalleryState,
} from '@/entities/gallery/model/schema';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';

export type WorkHallId = GalleryHallId | 'photo';

export const WORK_HALL_IDS: readonly WorkHallId[] = ['photo', ...GALLERY_HALL_IDS];

/** 관리자 화면에서 쓰는 관 이름입니다. */
export const WORK_HALL_LABELS: Record<WorkHallId, string> = {
  commission: 'Commercial',
  illustration: 'Whimsical',
  photo: 'Photo',
  portfolio: 'Office',
};

/** 그림과 사진을 같은 화면에서 다루기 위한 모양입니다. */
export type GalleryWork = GalleryArtworkText & {
  /** 사진은 크기를 저장하지 않아, 이미지를 받은 뒤에 알 수 있습니다. */
  aspect: number | null;
  fullSrc: string;
  hallId: WorkHallId;
  id: string;
  onHome: boolean;
  thumbSrc: string;
};

const PHOTO_THUMB_WIDTH = 640;
const PHOTO_FULL_WIDTH = 1920;

/**
 * 공개 사진은 이미지 최적화 경로로 작게 받습니다.
 */
const buildPhotoUrl = (publicUrl: string, width: number) =>
  `/_next/image?url=${encodeURIComponent(publicUrl)}&w=${width}&q=75`;

/**
 * 사진과 그림을 관 순서대로 이어 붙입니다.
 */
export const createWorks = (state: GalleryState, photoFiles: PhotoFileItem[]): GalleryWork[] => [
  ...mergePhotos(photoFiles, state.photos).map(
    ({ description, filePath, onHome, period, publicUrl, title, translations }): GalleryWork => ({
      aspect: null,
      description,
      fullSrc: buildPhotoUrl(publicUrl, PHOTO_FULL_WIDTH),
      hallId: 'photo',
      id: filePath,
      onHome,
      period,
      thumbSrc: buildPhotoUrl(publicUrl, PHOTO_THUMB_WIDTH),
      title,
      translations,
    }),
  ),
  ...GALLERY_HALL_IDS.flatMap(hallId =>
    state.artworks
      .filter(artwork => artwork.hallId === hallId)
      .map(
        ({ description, height, id, period, title, translations, width }): GalleryWork => ({
          aspect: width / height,
          description,
          fullSrc: buildGalleryImageUrl(id, 'full'),
          hallId,
          id,
          onHome: false,
          period,
          thumbSrc: buildGalleryImageUrl(id, 'wall'),
          title,
          translations,
        }),
      ),
  ),
];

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
    .filter(({ hallId }) => hallId === 'photo')
    .map(work => ({
      ...toWorkText(work),
      filePath: work.id,
      onHome: work.onHome,
      ...patchById[work.id],
    }));
