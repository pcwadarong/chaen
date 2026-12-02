import type { GalleryHallId } from '@/entities/gallery/model/halls';

/** 걸어 다니며 보는 관입니다. 커머셜과 Whimsical 관은 빛을 구운 모델을 따로 씁니다. */
export type WalkInHallId = Exclude<GalleryHallId, 'commission' | 'illustration'>;

export type GalleryRoomTheme = {
  /** 액자를 비추는 빛입니다. 어두운 벽에서 더 강합니다. */
  frameLight: { color: string; opacity: number };
  /** 액자 색입니다. 여러 개면 작품마다 돌아가며 씁니다. */
  frames: readonly string[];
  frameWidth: number;
  mat: string;
  shadowOpacity: number;
};

/** 관마다 다른 액자와 조명입니다. 벽과 가구는 관별 실내 컴포넌트가 정합니다. */
export const GALLERY_ROOM_THEMES: Record<WalkInHallId, GalleryRoomTheme> = {
  photo: {
    frameLight: { color: '#fff0d8', opacity: 0.24 },
    frameWidth: 0.05,
    frames: ['#c08a55'],
    mat: '#fffdf6',
    shadowOpacity: 0.28,
  },
  portfolio: {
    frameLight: { color: '#ffffff', opacity: 0.2 },
    frameWidth: 0.06,
    frames: ['#2f3b48'],
    mat: '#ffffff',
    shadowOpacity: 0.3,
  },
};
