import type { GalleryHallId } from '@/entities/gallery/model/halls';

export type GalleryRoomTheme = {
  accent: string;
  ceiling: string;
  floor: string;
  frame: string;
  rug: string;
  wall: string;
};

/** 관마다 다른 건물처럼 보이게 하는 실내 색입니다. */
export const GALLERY_ROOM_THEMES: Record<GalleryHallId, GalleryRoomTheme> = {
  commission: {
    accent: '#d8a84e',
    ceiling: '#2b1f36',
    floor: '#3a2730',
    frame: '#c9983f',
    rug: '#7b2f4b',
    wall: '#54406b',
  },
  illustration: {
    accent: '#5f8d62',
    ceiling: '#fff9ec',
    floor: '#b98a5b',
    frame: '#8a5f3a',
    rug: '#8fb08a',
    wall: '#f3e6cb',
  },
  portfolio: {
    accent: '#3f6fa3',
    ceiling: '#f4f7fa',
    floor: '#8a6a4c',
    frame: '#2f3b48',
    rug: '#54789c',
    wall: '#cfdae4',
  },
};
