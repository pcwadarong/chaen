/** 마을과 실내가 공유하는 재질 원본입니다. */
export const DETAIL_URL = '/textures/village_detail.v4.webp';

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

export const FINISHES = ['brass', 'cloth', 'glass', 'iron', 'leaf', 'rawWood'] as const;
/** 외관 파일에서 공통 반사 표를 읽는 순서입니다. */
export const SURFACE_KINDS = ['paint', ...DETAIL_LAYERS, ...FINISHES] as const;
/** 외관 UV를 16비트 정수로 저장할 때 한 축에 담을 수 있는 반복 횟수입니다. */
export const EXTERIOR_UV_SPAN = 16;

export type Finish = (typeof FINISHES)[number];

/** 알파 하위 5비트 중 0~15는 이끼의 농도, 16부터는 결 위에 입히는 마감입니다. */
export const FINISH_START = 16;
export const SURFACE_STRIDE = 32;
export const FINISH_TAG = Object.fromEntries(
  FINISHES.map((name, index) => [name, FINISH_START + index]),
) as Record<Finish, number>;

/** 점의 색에서 남는 네 번째 값에 겉면의 종류를 적습니다. 없으면 매끈합니다. */
export const encodeSurface = (surface?: Surface) =>
  surface ? (DETAIL_LAYERS.indexOf(surface) + 1) * SURFACE_STRIDE : 0;
