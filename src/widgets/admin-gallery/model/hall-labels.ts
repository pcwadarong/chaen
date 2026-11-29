import type { GalleryHallId } from '@/entities/gallery/model/halls';

/** 관리자 화면에서 쓰는 관 이름입니다. */
export const GALLERY_HALL_LABELS: Record<GalleryHallId, string> = {
  commission: '캐릭터·커미션관',
  illustration: '일러스트관',
  portfolio: '사무실(포폴)',
};
