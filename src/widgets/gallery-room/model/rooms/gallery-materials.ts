import { INTERIOR_MAPS, INTERIOR_WOOD, WEAVE_DETAIL } from '@/entities/scene/model/interior-maps';
import type { RoomFinish, RoomMap } from '@/widgets/gallery-room/model/room-spec';

/** 한 방에서 같은 무늬를 여러 번 올리지 않도록 표면별로 한 이름만 씁니다. */
export const GALLERY_MAPS = {
  ...INTERIOR_MAPS,
  tile: { color: false, path: '/textures/gallery_tile.v1.webp', repeat: 1 },
  wood: INTERIOR_WOOD,
} as const satisfies Record<string, RoomMap>;

/** 방마다 다른 가구의 바탕색은 유지하고, 천의 짜임과 칠의 윤기만 맞춥니다. */
export const GALLERY_FINISHES = {
  leaf: { kind: 'leaf' },
  metal: { kind: 'brass' },
  paint: { kind: 'paint' },
  stone: { kind: 'stone' },
  woven: { kind: 'cloth', detail: WEAVE_DETAIL },
} as const;

/** 색 그림의 UV는 유지하고 그 위에 입힐 결이나 광택만 고릅니다. */
export const texturedFinish = (map: string): RoomFinish | undefined => {
  if (map === 'wood') return { kind: 'wood' };
  if (map === 'rug' || map === 'check') return GALLERY_FINISHES.woven;
};
