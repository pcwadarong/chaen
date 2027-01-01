import type { DayTime } from '@/entities/scene/model/day-time';

/** 갤러리의 둥근 창과 관측 돔 모두 방문 시각에 맞춰 한 풍경을 공유합니다. */
export const WINDOW_VIEWS = {
  dawn: '/textures/illustration_window_dawn.v2.webp',
  evening: '/textures/illustration_window_evening.v2.webp',
  morning: '/textures/illustration_window_morning.v2.webp',
  sunset: '/textures/illustration_window_sunset.v2.webp',
} as const satisfies Record<DayTime, string>;

/** 갤러리와 연구실의 가구에 함께 쓰는 판재와 단면입니다. */
export const INTERIOR_WOOD = {
  color: true,
  path: '/textures/gallery_wood.v1.webp',
  repeat: 1,
} as const;

/** 실내에 공통으로 쓰는 마루 원색과 천의 명암입니다. */
export const INTERIOR_MAPS = {
  floor: { color: true, path: '/textures/illustration_floor.v2.webp', repeat: 1 },
  weave: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 1 },
} as const;

/** 갤러리부터 사무실과 연구실까지 같은 실 굵기와 대비로 짜임을 입힙니다. */
export const WEAVE_DETAIL = { map: 'weave', perMeter: 5, strength: 0.22 } as const;

/** 일러스트관 마루의 원래 선형 색에 밝기 보정 1.45를 적용한 값입니다. */
export const OAK_FLOOR = {
  kind: 'tinted',
  map: 'floor',
  sheen: 0.16,
  tileMeters: 3.4,
  tint: [0.996, 0.369, 0.142],
  wash: { amount: 0.32, color: [0.62, 0.56, 0.5] },
} as const;
