/** 갤러리 관 식별자 목록입니다. URL 세그먼트와 저장 키로 함께 쓰입니다. */
export const GALLERY_HALL_IDS = ['illustration', 'commission', 'portfolio'] as const;

export type GalleryHallId = (typeof GALLERY_HALL_IDS)[number];

/**
 * 문자열이 실제 관 식별자인지 판별합니다.
 */
export const isGalleryHallId = (value: string): value is GalleryHallId =>
  GALLERY_HALL_IDS.includes(value as GalleryHallId);
