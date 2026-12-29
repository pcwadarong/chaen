/** 순서는 `scripts/build-village-detail.mjs`의 `SURFACES`와 같아야 합니다. */
export const DETAIL_LAYERS = ['grass', 'dirt', 'stone', 'plaster', 'wood', 'roof'] as const;

/** 결을 입힐 겉면의 종류입니다. */
export type Surface = (typeof DETAIL_LAYERS)[number];

/** 텍스처 한 장이 덮는 길이(m)입니다. */
export const SURFACE_SIZE: Record<Surface, number> = {
  dirt: 3.2,
  grass: 7,
  plaster: 3,
  roof: 2.6,
  stone: 2.2,
  wood: 1.5,
};

export const ROOM_FINISH = { brass: 1, cloth: 2, glass: 3 } as const;
export type RoomFinish = keyof typeof ROOM_FINISH;

/** 점의 색에서 남는 네 번째 값에 겉면의 종류를 적습니다. 없으면 매끈합니다. */
export const encodeSurface = (surface?: Surface) =>
  surface ? (DETAIL_LAYERS.indexOf(surface) + 1) * 32 : 0;
