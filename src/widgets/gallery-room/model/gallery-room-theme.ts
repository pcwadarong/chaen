import type { GalleryHallId } from '@/entities/gallery/model/halls';

export type GalleryRoomTheme = {
  /** 액자를 비추는 빛입니다. 어두운 벽에서 더 강합니다. */
  frameLight: { color: string; opacity: number };
  /** 액자 색입니다. 여러 개면 작품마다 돌아가며 씁니다. */
  frames: readonly string[];
  frameWidth: number;
  hasPictureLamp: boolean;
  mat: string;
  shadowOpacity: number;
};

/** 관마다 다른 액자와 조명입니다. 벽과 가구는 관별 실내 컴포넌트가 정합니다. */
export const GALLERY_ROOM_THEMES: Record<GalleryHallId, GalleryRoomTheme> = {
  commission: {
    frameLight: { color: '#ffdca0', opacity: 0.58 },
    frameWidth: 0.05,
    frames: ['#17161f'],
    hasPictureLamp: true,
    mat: '#f4f1ea',
    shadowOpacity: 0.5,
  },
  illustration: {
    frameLight: { color: '#fff6dc', opacity: 0.22 },
    frameWidth: 0.11,
    frames: ['#d9573f', '#e9ad3c', '#3f7f6b', '#3d6ea5', '#b98552'],
    hasPictureLamp: false,
    mat: '#fffdf6',
    shadowOpacity: 0.28,
  },
  portfolio: {
    frameLight: { color: '#ffffff', opacity: 0.2 },
    frameWidth: 0.06,
    frames: ['#2f3b48'],
    hasPictureLamp: false,
    mat: '#ffffff',
    shadowOpacity: 0.3,
  },
};
