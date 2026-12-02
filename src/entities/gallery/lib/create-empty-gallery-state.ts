import type { GalleryState } from '@/entities/gallery/model/schema';

/**
 * 저장된 설정이 하나도 없을 때의 상태를 만듭니다. 코드가 없으므로 아무도 들어올 수 없습니다.
 */
export const createEmptyGalleryState = (): GalleryState => ({
  artworks: [],
  halls: {
    commission: { enabled: true },
    illustration: { enabled: true },
    photo: { enabled: false, isPublic: false },
    portfolio: { enabled: true },
  },
  photos: [],
  placements: {},
  tickets: [],
  version: 1,
});
