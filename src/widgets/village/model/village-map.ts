import { findRiver, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

export type VillagePlaceId = 'board' | 'gallery' | 'lab' | 'office' | 'studio';

/** 마을의 건물입니다. 정면은 모두 남쪽입니다. */
export type VillagePlace = Spot & {
  /** 앞벽에서 문이 있는 자리입니다. 건물 가운데에서 옆으로 `x`만큼 떨어졌고, 폭의 절반이 `halfWidth`입니다. */
  door: { halfWidth: number; x: number };
  /** 바닥의 높이입니다. 건물 둘레의 땅을 이 높이로 고릅니다. */
  floor: number;
  /** 땅에서 지붕 끝까지의 높이입니다. 이름표를 그 위에 띄웁니다. */
  height: number;
  id: VillagePlaceId;
  /** 벽보다 넓은 지붕입니다. 바닥에서 `from`만큼 위부터 있어, 처마 밑은 걸을 수 있습니다. */
  roof: { from: number; halfX: number; halfZ: number };
  /** 벽과 기둥이 차지하는 폭과 깊이의 절반입니다. */
  size: { halfX: number; halfZ: number };
};

export type Tree = Spot & { scale: number };

/** 길 하나입니다. 점을 부드럽게 이어 땅에 그립니다. */
export type VillagePath = { points: readonly (readonly [x: number, z: number])[]; width: number };

/** 마을 한가운데의 광장입니다. 여기서 시작하고, 길이 모두 여기로 모입니다. */
export const VILLAGE_PLAZA = { floor: 0.6, radius: 5.6, x: 0, z: 6 } as const;

/** 처음 서는 자리입니다. 강 건너 언덕 위의 갤러리를 바라봅니다. */
export const VILLAGE_SPAWN: Spot = { x: 0, z: 9 };

/** 걸어 다닐 수 있는 둥근 땅입니다. 바깥은 언덕과 나무로 보이기만 합니다. */
export const VILLAGE_BOUNDS = { radius: 25, x: 1, z: -1 } as const;

/** 광장을 빙 두르지 않게, 거리와 방향을 저마다 다르게 두었습니다. 광장에서 걸어서 3~5초입니다. */
export const VILLAGE_PLACES: readonly VillagePlace[] = [
  {
    door: { halfWidth: 4.7, x: 0 },
    floor: 2.25,
    height: 7.4,
    id: 'gallery',
    roof: { from: 4.4, halfX: 6.3, halfZ: 4.4 },
    size: { halfX: 6.2, halfZ: 4.3 },
    x: -2,
    z: -20,
  },
  {
    door: { halfWidth: 0.65, x: 0 },
    floor: 0.9,
    height: 5.6,
    id: 'office',
    roof: { from: 3, halfX: 3.5, halfZ: 2.8 },
    size: { halfX: 3, halfZ: 2.4 },
    x: -14,
    z: 2.4,
  },
  {
    door: { halfWidth: 0.75, x: 1.6 },
    floor: 0.5,
    height: 5.2,
    id: 'studio',
    roof: { from: 3.2, halfX: 4.1, halfZ: 2.5 },
    size: { halfX: 4, halfZ: 2.4 },
    x: 19.5,
    z: 1,
  },
  {
    door: { halfWidth: 1.6, x: 0 },
    floor: 0.6,
    height: 3.1,
    id: 'board',
    roof: { from: 2.4, halfX: 2, halfZ: 0.45 },
    size: { halfX: 1.8, halfZ: 0.25 },
    x: -6.4,
    z: 1.6,
  },
  {
    door: { halfWidth: 0.75, x: 0 },
    floor: 2.1,
    height: 4.6,
    id: 'lab',
    roof: { from: 2.2, halfX: 3, halfZ: 3 },
    size: { halfX: 3, halfZ: 3 },
    x: 13.5,
    z: -14.5,
  },
];

/**
 * 갤러리 언덕의 단입니다. 남쪽에서 북쪽으로 오르고, 돌로 쌓은 앞면이 동서로 놓입니다.
 *
 * `front`는 땅을 그리는 격자의 줄보다 0.1m 남쪽이어야 합니다. 어긋나면 흙이 돌 앞으로 비어져 나옵니다.
 */
export const VILLAGE_LEDGES = [
  { base: 0.95, front: -11.1, halfX: 7.5, top: 1.6, x: -2 },
  { base: 1.6, front: -13.9, halfX: 6.4, top: 2.25, x: -2 },
] as const;
/** 단 위에 얹은 돌의 앞뒤 폭(m)입니다. 땅이 높아지는 자리를 덮습니다. */
export const LEDGE_DEPTH = 0.9;
/** 단마다 가운데에 놓인 돌계단입니다. `run`은 앞으로 나온 길이(m)입니다. */
export const LEDGE_STAIRS = { halfWidth: 1.4, run: 1.3, x: -2 } as const;

export const VILLAGE_SIGNPOST: Spot = { x: 3, z: 0.6 };

/** 광장 둘레의 긴 의자입니다. `turn`은 앉아서 보는 쪽이고, 0이면 남쪽입니다(°). */
export const VILLAGE_BENCHES: readonly (Spot & { turn: number })[] = [
  { turn: 125, x: -4.4, z: 9.4 },
  { turn: -125, x: 4.4, z: 9.4 },
];

/** 등의 불빛이 땅에서 떨어진 높이(m)입니다. */
export const LAMP_HEIGHT = 2.03;

/** 길가의 등입니다. */
export const VILLAGE_LAMPS: readonly Spot[] = [
  { x: -3.3, z: -0.5 },
  { x: 5.6, z: 3.4 },
  { x: -7.4, z: 8.6 },
  { x: 2.6, z: 19 },
  { x: -4.6, z: -10.3 },
  { x: 6.8, z: -11.4 },
  { x: 16.6, z: 8.6 },
];

export const VILLAGE_PATHS: readonly VillagePath[] = [
  // 갤러리
  {
    points: [
      [0, 3],
      [0.5, -1],
      [-0.2, -5],
      [-1, -9.2],
      [-2, -10.6],
      [-2, -13],
      [-2, -17.5],
    ],
    width: 2.3,
  },
  // 사무실
  {
    points: [
      [-3, 7],
      [-8, 7.6],
      [-14, 7.2],
      [-14, 3.6],
    ],
    width: 1.8,
  },
  // 작업실
  {
    points: [
      [3, 6.4],
      [11, 6.2],
      [17, 6.6],
      [21.1, 6.2],
      [21.1, 2.4],
    ],
    width: 1.8,
  },
  // 연구실
  {
    points: [
      [-1.2, -9.7],
      [4, -9.8],
      [10, -9.7],
      [13.5, -10.2],
      [13.5, -12.5],
    ],
    width: 1.4,
  },
  // 게시판
  {
    points: [
      [-3, 4.4],
      [-6.4, 3.2],
    ],
    width: 2,
  },
  // 마을 어귀
  {
    points: [
      [0, 10],
      [-0.6, 15],
      [1, 20],
      [0.4, 27],
    ],
    width: 2,
  },
];

/** 마을 안의 나무입니다. 길과 문 앞, 광장에서 갤러리로 트인 자리를 비워 하나씩 놓았습니다. */
const INNER_TREES: readonly Tree[] = [
  { scale: 1.1, x: -19.5, z: 5 },
  { scale: 0.85, x: -9.4, z: 11.6 },
  { scale: 1, x: -15, z: 13 },
  { scale: 0.9, x: -10, z: -1.6 },
  { scale: 1.1, x: -12.5, z: -12.5 },
  { scale: 0.9, x: -18, z: -13.5 },
  { scale: 0.95, x: 6.8, z: -15.5 },
  { scale: 0.85, x: 19, z: -9 },
  { scale: 1, x: 13.4, z: -4.6 },
  { scale: 1.05, x: 18, z: 12.5 },
  { scale: 0.9, x: 7, z: 18.5 },
  { scale: 1.1, x: -5.6, z: 17.5 },
];

const RING_TREE_COUNT = 32;

/**
 * 마을을 둘러싼 나무입니다. 걸을 수 있는 땅의 끝이 보이지 않는 벽처럼 느껴지지 않게 합니다.
 */
const createRingTrees = (): Tree[] =>
  Array.from({ length: RING_TREE_COUNT }, (_, index) => {
    const angle = (index / RING_TREE_COUNT) * Math.PI * 2;
    // 늘 같은 자리에 서도록 난수 대신 번호로 흐트러뜨립니다.
    const wobble = Math.sin(index * 12.9898) * 0.5 + 0.5;
    const radius = VILLAGE_BOUNDS.radius + 2.4 + wobble * 6;

    return {
      scale: 1 + wobble * 0.6,
      x: VILLAGE_BOUNDS.x + Math.sin(angle) * radius,
      z: VILLAGE_BOUNDS.z + Math.cos(angle) * radius,
    };
  }).filter(tree => findRiver(tree).distance > VILLAGE_RIVER.halfWidth + 1.8);

export const VILLAGE_TREES: readonly Tree[] = [...INNER_TREES, ...createRingTrees()];

export const TREE_HEIGHT = 4;
