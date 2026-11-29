import type { GalleryArtwork } from '@/entities/gallery/model/schema';

/**
 * 이름이 없는 작품도 구분할 수 있도록 같은 관 안의 순서로 부릅니다.
 */
export const getArtworkLabel = (
  artworks: GalleryArtwork[],
  { hallId, id, title }: GalleryArtwork,
) =>
  title ||
  `작품 ${artworks.filter(artwork => artwork.hallId === hallId).findIndex(artwork => artwork.id === id) + 1}`;
