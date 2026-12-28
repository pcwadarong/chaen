import type { RoomFloor, RoomMap } from '@/widgets/gallery-room/model/room-spec';

/** 한 방에서 같은 무늬를 여러 번 올리지 않도록 표면별로 한 이름만 씁니다. */
export const GALLERY_MAPS = {
  floor: { color: true, path: '/textures/illustration_floor.v2.webp', repeat: 1 },
  tile: { color: false, path: '/textures/gallery_tile.v1.webp', repeat: 1 },
  weave: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 1 },
  wood: { color: true, path: '/textures/gallery_wood.v1.webp', repeat: 1 },
} as const satisfies Record<string, RoomMap>;

/** 방마다 다른 가구의 바탕색은 유지하고, 천의 짜임과 칠의 윤기만 맞춥니다. */
export const GALLERY_FINISHES = {
  metal: { blur: 1.5, sheen: 0.75 },
  paint: { blur: 4, sheen: 0.05 },
  woven: { detail: { map: 'weave', perMeter: 5, strength: 0.22 } },
} as const;

/** 일러스트관 마루의 원래 선형 색에 밝기 보정 1.45를 적용한 값입니다. */
export const OAK_FLOOR = {
  kind: 'tinted',
  map: 'floor',
  sheen: 0.16,
  tileMeters: 3.4,
  tint: [0.996, 0.369, 0.142],
  wash: { amount: 0.32, color: [0.62, 0.56, 0.5] },
} as const satisfies RoomFloor;
