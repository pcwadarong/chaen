import type { Spot } from '@/widgets/village/model/village-river';

export type VillagePlaceId = 'board' | 'gallery' | 'lab' | 'office' | 'studio';

/** 바닥 중심을 축으로 남쪽에서 동쪽으로 돌아간 각도(°)입니다. */
type Placement = Spot & { turn: number };

/** 건물의 문과 처마, 벽은 회전 전의 정면(+z)을 기준으로 잽니다. */
export type VillagePlace = Placement & {
  /** 앞벽에서 문이 있는 자리입니다. 건물 가운데에서 옆으로 `x`만큼 떨어졌고, 폭의 절반이 `halfWidth`입니다. */
  door: { halfWidth: number; x: number };
  /** 바닥의 높이입니다. 건물 둘레의 땅을 이 높이로 고릅니다. */
  floor: number;
  /** 땅에서 지붕 끝까지의 높이입니다. 이름표를 그 위에 띄웁니다. */
  height: number;
  id: VillagePlaceId;
  /** 벽보다 넓은 지붕입니다. 바닥에서 `from`만큼 위부터 있어, 처마 밑은 걸을 수 있습니다. */
  roof: { from: number; halfX: number; halfZ: number };
  /** 바닥 중심을 고정하고 원본 외관과 대체 도형에 적용하는 배율입니다. 생략하면 원래 크기입니다. */
  scale?: number;
  /** 벽과 기둥이 차지하는 폭과 깊이의 절반입니다. */
  size: { halfX: number; halfZ: number };
};

/** 건물 기준으로 잰 문이나 소품의 위치를 마을 좌표로 옮깁니다. */
export const fromPlace = (place: Placement, local: Spot): Spot => {
  const angle = (place.turn * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return { x: place.x + local.x * cos + local.z * sin, z: place.z - local.x * sin + local.z * cos };
};

/** 마을에서 본 위치를 건물의 좌우(x)와 앞뒤(z) 거리로 바꿉니다. */
export const toPlace = (place: Placement, spot: Spot): Spot => {
  const angle = (place.turn * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const x = spot.x - place.x;
  const z = spot.z - place.z;
  return { x: x * cos - z * sin, z: x * sin + z * cos };
};

export type Tree = Spot & { scale: number };

/** 길 하나입니다. 점을 부드럽게 이어 땅에 그립니다. */
export type VillagePath = { points: readonly (readonly [x: number, z: number])[]; width: number };

/** 어귀에서 오른쪽으로 돌면 나오는 광장입니다. 중앙에서 다리와 갤러리 문이 일직선으로 보입니다. */
export const VILLAGE_PLAZA = { floor: 0.6, radius: 5.6, x: 0, z: 6 } as const;

/** 가로수길에서 처음 서는 자리입니다. 뒤쪽 길은 풍경으로만 이어집니다. */
export const VILLAGE_SPAWN: Spot = { x: -12.75, z: 20 };

/** 입구 꽃밭에 세운 안내판입니다. 그림과 충돌, 누르는 범위를 함께 맞춥니다. */
export const GUIDE_SIGN = {
  x: -14.45,
  z: 17.65,
  turn: 25,
  halfX: 0.45,
  halfZ: 0.09,
  top: 1.04,
} as const;

/** 마을을 감싸는 둥근 경계입니다. 남쪽은 시작선까지만 걷습니다. 바깥은 언덕과 나무로 보이기만 합니다. */
export const VILLAGE_BOUNDS = { radius: 25, x: -3, z: -1 } as const;

/** 방명록 원점에서 파랑새가 앉는 왼쪽 용마루까지의 거리와 높이(m), 새 전체의 배율입니다. */
export const BOARD_PERCH = { x: -1.04, y: 3.08, scale: 0.55 } as const;

/** 아틀리에의 문, 지붕, 벽은 외관과 같은 비율로 줄입니다. */
const STUDIO_SCALE = 0.9;

/** 샛길을 따라 오르면 아틀리에와 모닥불 공터가 같은 언덕에 놓입니다. */
export const STUDIO_FLOOR = 1.95;
/** 다리 건너 첫 계단 아래와 두 계단참의 높이(m)입니다. */
const GALLERY_HILL = { base: 1.4, middle: 2.1, floor: 2.8 } as const;

/** 광장과 같은 강둑에 사무실과 아틀리에, 연구실을 놓고 갤러리만 다리 건너에 둡니다. */
export const VILLAGE_PLACES: readonly VillagePlace[] = [
  {
    door: { halfWidth: 1.4, x: 0 },
    floor: GALLERY_HILL.floor,
    height: 7.5,
    id: 'gallery',
    turn: 0,
    roof: { from: 4.4, halfX: 6.3, halfZ: 4.7 },
    size: { halfX: 6.2, halfZ: 4.3 },
    x: VILLAGE_PLAZA.x,
    z: -20,
  },
  {
    door: { halfWidth: 0.65, x: 0 },
    floor: 0.9,
    height: 5.6,
    id: 'office',
    turn: 42,
    roof: { from: 3, halfX: 3.5, halfZ: 2.8 },
    size: { halfX: 3, halfZ: 2.4 },
    x: -16.7,
    z: 10.5,
  },
  {
    door: { halfWidth: 0.75, x: 1.6 },
    floor: 0.6,
    height: 6.75,
    id: 'lab',
    turn: -35,
    roof: { from: 2.6, halfX: 4.1, halfZ: 2.95 },
    size: { halfX: 4, halfZ: 2.55 },
    x: 13.55,
    z: 3.6,
  },
  {
    door: { halfWidth: 1.6, x: 0 },
    floor: 0.6,
    height: 3.1,
    id: 'board',
    turn: 0,
    roof: { from: 2.4, halfX: 2, halfZ: 0.45 },
    size: { halfX: 1.8, halfZ: 0.25 },
    x: 3.75,
    z: 0.15,
  },
  {
    door: { halfWidth: 0.85 * STUDIO_SCALE, x: -0.9 * STUDIO_SCALE },
    floor: STUDIO_FLOOR,
    height: 5.74 * STUDIO_SCALE,
    id: 'studio',
    turn: 31,
    roof: { from: 2.87 * STUDIO_SCALE, halfX: 3.3 * STUDIO_SCALE, halfZ: 3.35 * STUDIO_SCALE },
    scale: STUDIO_SCALE,
    size: { halfX: 3 * STUDIO_SCALE, halfZ: 3 * STUDIO_SCALE },
    x: -20.2,
    z: -2.5,
  },
];

/**
 * 갤러리 언덕의 단입니다. 남쪽에서 북쪽으로 오르고, 돌로 쌓은 앞면이 동서로 놓입니다.
 *
 * `landing`은 위쪽 계단에서 갤러리 문까지 이어지는 돌계단참입니다.
 * `front`는 땅을 그리는 격자의 줄보다 0.1m 남쪽이어야 합니다. 어긋나면 흙이 돌 앞으로 비어져 나옵니다.
 */
export const VILLAGE_LEDGES = [
  {
    base: GALLERY_HILL.base,
    front: -11.1,
    halfX: 7.5,
    landing: null,
    stairHalfWidth: 1.4,
    top: GALLERY_HILL.middle,
    x: VILLAGE_PLAZA.x,
  },
  {
    base: GALLERY_HILL.middle,
    front: -13.9,
    halfX: 6.4,
    landing: { depth: 2.7, halfWidth: 4.3 },
    stairHalfWidth: 3.65,
    top: GALLERY_HILL.floor,
    x: VILLAGE_PLAZA.x,
  },
] as const;
/** 단 위에 얹은 돌의 앞뒤 폭(m)입니다. 땅이 높아지는 자리를 덮습니다. */
export const LEDGE_DEPTH = 0.9;
/** 단마다 가운데에 놓인 돌계단입니다. `run`은 앞으로 나온 길이(m)입니다. */
export const LEDGE_STAIRS = { run: 1.3, x: VILLAGE_PLAZA.x } as const;

/** 갤러리 위 계단 양옆의 돌 난간입니다. 렌더링과 충돌 판정이 같은 바닥 면적을 사용합니다. */
export const GALLERY_RAILS = VILLAGE_LEDGES.flatMap(ledge => {
  if (!ledge.landing) return [];
  const halfX = 0.2;
  const halfZ = LEDGE_STAIRS.run / 2 + 0.26;
  return [-1, 1].map(side => ({
    halfX,
    halfZ,
    ledge,
    side,
    x: LEDGE_STAIRS.x + side * (ledge.stairHalfWidth + halfX),
    z: ledge.front + LEDGE_STAIRS.run / 2,
  }));
});

/** 어귀에서 아틀리에와 광장으로 갈라지는 자리입니다. */
export const VILLAGE_SIGNPOST: Spot = { x: -10.1, z: 5.7 };

/** 정식 외관을 놓기 전, 임시 소품과 지면이 함께 쓰는 자리와 크기입니다. */
export const PHOTO_BOOTH = { x: 7.4, z: 0.75, halfX: 1.05, halfZ: 0.86, top: 3.1 } as const;
export const CAMPFIRE = { x: -14, z: -1.5, radius: 0.85 } as const;
// 불을 보는 방향으로 두면 통나무 양 끝에서도 가운데와 같은 폭으로 지나갈 수 있습니다.
export const CAMP_LOGS = [114, -80].map(turn => ({
  ...fromPlace({ ...CAMPFIRE, turn }, { x: 0, z: -1.82 }),
  turn,
}));

/** 광장 둘레의 긴 의자입니다. `turn`은 앉아서 보는 쪽이고, 0이면 남쪽입니다(°). */
export const VILLAGE_BENCHES: readonly (Spot & { turn: number })[] = [
  { turn: 125, x: -4.4, z: 9.4 },
  { turn: -125, x: 4.4, z: 9.4 },
];

/** 다리로 통하는 가운데 길과 광장 서쪽 진입로를 비운 광장 가구입니다. */
export const SKETCH_TABLE = { x: -3.53, z: 8.79, radius: 0.49, top: 0.91 } as const;
export const FLOWER_TUBS = [
  { x: -3.56, z: 10.45, byBench: true },
  { x: 3.56, z: 10.45, byBench: true },
  { x: 5.16, z: 8.25, byBench: true },
  { x: -5.16, z: 8.25, byBench: true },
  { x: -4.49, z: 2.02, byBench: false },
  { x: -2.47, z: 0.85, byBench: false },
].map(spot => ({ ...spot, radius: 0.34, top: 0.68 }));
export const PLAZA_FURNITURE = [SKETCH_TABLE, ...FLOWER_TUBS];

/** 등의 불빛이 땅에서 떨어진 높이(m)입니다. */
export const LAMP_HEIGHT = 2.03;

/** 길가의 등입니다. */
export const VILLAGE_LAMPS: readonly Spot[] = [
  { x: -3.3, z: 0.2 },
  { x: 7.1, z: 5.1 },
  { x: -5.8, z: 4.3 },
  { x: -7.7, z: 15.4 },
  { x: -4.6, z: -10.3 },
  { x: 4.6, z: -10.3 },
  { x: 6, z: 8.6 },
];

/** 마지막 구간이 문과 수직으로 만나도록 문 중심과 그 앞의 점을 잇습니다. */
const approach = (id: VillagePlaceId, distance: number) => {
  const place = VILLAGE_PLACES.find(place => place.id === id)!;
  return [distance, 0].map(offset => {
    const { x, z } = fromPlace(place, { x: place.door.x, z: place.size.halfZ + offset });
    return [x, z] as const;
  });
};

const FORK = [-9.9, 7.5] as const;
const OFFICE_TURN = [-12.45, 15.1] as const;

export const VILLAGE_PATHS: readonly VillagePath[] = [
  // 카메라를 뒤로 돌려도 어귀가 막다른 길처럼 보이지 않게 숲 너머까지 잇습니다.
  {
    points: [
      [-29, 32],
      [-25, 28.7],
      [-18.5, 27.6],
      [-14.1, 23.1],
      [VILLAGE_SPAWN.x, VILLAGE_SPAWN.z],
      OFFICE_TURN,
      [-10.9, 12],
      FORK,
      [-8.1, 6.2],
      [-4, 6],
    ],
    width: 1.65,
  },
  { points: [OFFICE_TURN, ...approach('office', 1.8)], width: 1.45 },
  // 왼쪽으로 갈라지는 샛길은 아틀리에 문으로 이어집니다.
  {
    points: [FORK, [-13.8, 5], [-17, 3.8], ...approach('studio', 2.2)],
    width: 1.35,
  },
  // 광장, 다리, 갤러리 계단
  {
    points: [
      [VILLAGE_PLAZA.x, 3],
      [LEDGE_STAIRS.x, -17.5],
    ],
    width: 2.3,
  },
  // 연구실, 방명록, 포토부스
  {
    points: [[4, 6], [8.6, 7.55], ...approach('lab', 1.7)],
    width: 1.9,
  },
  {
    points: [
      [3.75, 3.5],
      [3.75, 0.6],
    ],
    width: 1.95,
  },
  {
    points: [
      [4, 4],
      [PHOTO_BOOTH.x, 3.3],
      [PHOTO_BOOTH.x, 1.5],
    ],
    width: 1.45,
  },
];

/** 굽이 바깥을 따라 가로수를 심고, 건물 입구와 카메라가 지나는 자리를 비워 둡니다. */
const AVENUE_TREES: readonly Tree[] = [
  { scale: 1.1, x: -22.3, z: 9 },
  { scale: 0.97, x: -23.9, z: 15.3 },
  { scale: 1.44, x: -12.55, z: 7.5 },
  { scale: 1.3, x: -5.75, z: 18.1 },
  { scale: 1.38, x: -19.85, z: 19.05 },
  { scale: 1.53, x: -7.0, z: 22.1 },
  { scale: 1.15, x: -18.9, z: 23.8 },
  { scale: 0.93, x: -6.4, z: 25.8 },
  { scale: 1.22, x: -15.1, z: 29.7 },
  { scale: 1.5, x: -20.2, z: 31.4 },
  { scale: 1.34, x: -25.9, z: 26.1 },
  { scale: 0.91, x: -22.5, z: 24.6 },
];

/** 아틀리에 왼편에서 강 건너까지 숲이 이어집니다. 모닥불과 문 앞은 비워 둡니다. */
const STUDIO_TREES: readonly Tree[] = [
  { scale: 0.85, x: -22.1, z: 3.4 },
  { scale: 1.42, x: -25.3, z: 1.7 },
  { scale: 1.12, x: -25.9, z: -2.7 },
  { scale: 1.58, x: -22.8, z: -7.8 },
  { scale: 0.94, x: -19.3, z: -8 },
  { scale: 1.22, x: -13.65, z: -4.6 },
  { scale: 0.84, x: -10.2, z: -1.8 },
  { scale: 0.83, x: -16.85, z: -5.6 },
  { scale: 1.18, x: -10.7, z: 2.25 },
  { scale: 1.04, x: -26.0, z: 6.2 },
  { scale: 1.72, x: -30.8, z: 4.9 },
  { scale: 1.18, x: -33.1, z: 1.2 },
  { scale: 1.49, x: -29.6, z: -1.5 },
  { scale: 0.93, x: -28.4, z: -5.8 },
  { scale: 1.6, x: -32.5, z: -8.9 },
  { scale: 1.32, x: -25.55, z: -9.5 },
  { scale: 1.05, x: -24.8, z: -16.9 },
  { scale: 1.68, x: -21.1, z: -18.5 },
  { scale: 1.29, x: -18.2, z: -14.8 },
  { scale: 0.88, x: -14.5, z: -11.9 },
];

/** 계단 옆에는 작은 나무만 두고, 갤러리 지붕 뒤편 언덕에 큰 나무를 여러 겹 심습니다. */
const GALLERY_TREES: readonly Tree[] = [
  { scale: 0.91, x: -9.8, z: -13.9 },
  { scale: 1.31, x: -12.8, z: -17.3 },
  { scale: 1.51, x: -9.3, z: -20.5 },
  { scale: 1.12, x: -17.1, z: -21.8 },
  { scale: 1.78, x: -13.5, z: -24.6 },
  { scale: 1.28, x: -16.2, z: -29.2 },
  { scale: 1.43, x: -8.5, z: -26.5 },
  { scale: 1.74, x: -10.8, z: -31.9 },
  { scale: 0.98, x: -5.9, z: -30.4 },
  { scale: 1.22, x: -3.1, z: -27.1 },
  { scale: 1.56, x: 0.3, z: -33.2 },
  { scale: 1.13, x: 3.7, z: -28.6 },
  { scale: 1.72, x: 7.9, z: -31.4 },
  { scale: 1.6, x: 9, z: -25.8 },
  { scale: 1.11, x: 12.8, z: -28.4 },
  { scale: 1.39, x: 15.7, z: -24.6 },
  { scale: 1.79, x: 13.6, z: -20.1 },
  { scale: 0.97, x: 9.2, z: -19.6 },
  { scale: 1.42, x: 10.4, z: -15.6 },
  { scale: 0.87, x: 13.9, z: -13.7 },
  { scale: 1.3, x: 18.7, z: -14.5 },
];

/** 광장과 연구실 앞에선 시야가 트이고, 동쪽 강둑과 남쪽 언덕에만 듬성듬성 나무가 보입니다. */
export const VILLAGE_TREES: readonly Tree[] = [
  ...AVENUE_TREES,
  ...STUDIO_TREES,
  ...GALLERY_TREES,
  { scale: 1.59, x: 23.6, z: -12.9 },
  { scale: 0.98, x: 21.5, z: -8.7 },
  { scale: 1.25, x: 20.4, z: 1.4 },
  { scale: 1.6, x: 25.6, z: 3.2 },
  { scale: 0.93, x: 24.7, z: 7.7 },
  { scale: 1.18, x: 16.4, z: 13.6 },
  { scale: 1.46, x: 19.3, z: 17.7 },
  { scale: 1.12, x: 13.2, z: 18.2 },
  { scale: 1.23, x: 7.8, z: 26.4 },
  { scale: 1.56, x: 2.5, z: 25.9 },
  { scale: 0.98, x: -0.9, z: 29.8 },
  { scale: 1.4, x: -29.2, z: 17.3 },
  { scale: 1.15, x: -30.5, z: 13.2 },
  // 어귀 양옆은 길의 굽이를 따라 심고, 이장실 진입로 쪽으로 간격을 벌립니다.
  { scale: 1.18, x: -16.14, z: 16.85 },
  { scale: 1.79, x: -15.65, z: 20.6 },
  { scale: 1.57, x: -16.15, z: 23.85 },
  { scale: 1.12, x: -7.2, z: 12.35 },
  { scale: 1.47, x: -8.05, z: 16.95 },
  { scale: 1.58, x: -10.05, z: 20.8 },
  { scale: 1.86, x: -10.49, z: 22.6 },
  { scale: 1.16, x: -13.45, z: 27.9 },
];

/** 흙길과 광장 가장자리의 화단입니다. 나무 밑에는 산책로와 가까운 곳에만 꽃을 심습니다. */
export const FLOWER_BEDS: readonly Spot[] = [
  { x: -6.25, z: 5.15 },
  { x: -4.56, z: 10.12 },
  { x: 4.56, z: 10.12 },
  { x: 2.95, z: 12.42 },
  { x: -2.76, z: 12.33 },
  { x: -4.29, z: 1.65 },
  { x: -2.42, z: -0.45 },
  { x: 1.72, z: 0.68 },
  { x: 5.6, z: 9.6 },
  { x: -17.7, z: 15.5 },
  { x: -13.3, z: 12.5 },
  { x: -14.35, z: 18.2 },
  { x: -10.2, z: 16.3 },
  { x: -10.7, z: 19.3 },
  { x: -15.1, z: 20.4 },
  { x: -21.1, z: 1.8 },
  { x: 9, z: 5.2 },
  { x: 15.7, z: 8.7 },
  { x: -5.3, z: -12.9 },
  { x: 5.3, z: -12.9 },
  ...AVENUE_TREES.filter(({ z }) => z <= VILLAGE_SPAWN.z),
];

export const TREE_HEIGHT = 4;
