/** 땅 위의 한 자리입니다. 단위는 미터이고, x는 동쪽, z는 남쪽입니다. 캐릭터의 키는 1.4m입니다. */
export type Spot = { x: number; z: number };

export type VillagePlaceId = 'board' | 'gallery' | 'lab' | 'office' | 'studio';

/** 마을의 건물입니다. 정면은 모두 남쪽입니다. */
export type VillagePlace = Spot & {
  /** 땅에서 지붕 끝까지의 높이입니다. 이름표를 그 위에 띄웁니다. */
  height: number;
  id: VillagePlaceId;
  /** 벽과 기둥이 차지하는 폭과 깊이의 절반입니다. */
  size: { halfX: number; halfZ: number };
};

/** 걸어서 지나갈 수 없는 것입니다. `top`은 땅에서 잰 높이이고, 카메라를 가리는지 볼 때 씁니다. */
export type Solid = Spot &
  (
    | { halfX: number; halfZ: number; kind: 'box'; top: number }
    | { cover: number; kind: 'circle'; radius: number; top: number }
  );

export type Tree = Spot & { scale: number };

/** 길 하나입니다. 점을 부드럽게 이어 땅에 그립니다. */
export type VillagePath = { points: readonly (readonly [x: number, z: number])[]; width: number };

/** 처음 서는 자리입니다. 북쪽의 갤러리를 바라봅니다. */
export const VILLAGE_SPAWN: Spot = { x: 0, z: 25 };

/** 걸어 다닐 수 있는 둥근 땅입니다. 바깥은 언덕과 나무로 보이기만 합니다. */
export const VILLAGE_BOUNDS = { radius: 29, x: 0, z: 1 } as const;

export const VILLAGE_PLACES: readonly VillagePlace[] = [
  { height: 7.4, id: 'gallery', size: { halfX: 6.2, halfZ: 4.3 }, x: 0, z: -20 },
  { height: 5.6, id: 'office', size: { halfX: 3, halfZ: 2.4 }, x: -12, z: 1 },
  { height: 5.2, id: 'studio', size: { halfX: 4, halfZ: 2.4 }, x: 12, z: 1 },
  { height: 3.1, id: 'board', size: { halfX: 1.8, halfZ: 0.25 }, x: -8, z: 17 },
  { height: 4.6, id: 'lab', size: { halfX: 3, halfZ: 3 }, x: 17, z: -15.5 },
];

export const VILLAGE_SIGNPOST: Spot = { x: 4, z: 19 };

/** 길가의 등입니다. */
export const VILLAGE_LAMPS: readonly Spot[] = [
  { x: -1.9, z: 22 },
  { x: 2.6, z: 13 },
  { x: -2.6, z: 8.6 },
  { x: 2.6, z: -3 },
  { x: -2, z: -10 },
  { x: 2.4, z: -15 },
];

export const VILLAGE_PATHS: readonly VillagePath[] = [
  {
    points: [
      [0, 31],
      [1.4, 19],
      [-0.6, 10],
      [0.6, 1],
      [0, -9],
      [0, -17],
    ],
    width: 2.8,
  },
  {
    points: [
      [0, 6],
      [-5, 6.8],
      [-12, 5.8],
      [-12, 3],
    ],
    width: 1.9,
  },
  {
    points: [
      [0, 6],
      [5, 6.8],
      [13.6, 5.8],
      [13.6, 3],
    ],
    width: 1.9,
  },
  {
    points: [
      [0.6, 16],
      [-3, 18.6],
      [-8, 18.6],
    ],
    width: 1.7,
  },
  {
    points: [
      [0, -11],
      [8, -11],
      [17, -11.6],
      [17, -13],
    ],
    width: 1.7,
  },
];

/** 마을 안의 나무입니다. 길과 문 앞을 비워 하나씩 놓았습니다. */
const INNER_TREES: readonly Tree[] = [
  { scale: 1.1, x: -18, z: 5 },
  { scale: 0.9, x: -6, z: -3 },
  { scale: 1, x: 6.5, z: -4.5 },
  { scale: 1.2, x: 20, z: 5 },
  { scale: 1, x: 13, z: 15 },
  { scale: 0.85, x: 9.5, z: 20 },
  { scale: 1, x: -16, z: 13.5 },
  { scale: 1.15, x: -12, z: -15 },
  { scale: 0.95, x: -18.5, z: -10 },
];

const RING_TREE_COUNT = 34;
/** 처음 서는 자리의 뒤쪽은 카메라가 서는 곳이라 나무를 비웁니다. */
const RING_GAP = { halfX: 11, z: 18 } as const;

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
  }).filter(({ x, z }) => !(z > RING_GAP.z && Math.abs(x) < RING_GAP.halfX));

export const VILLAGE_TREES: readonly Tree[] = [...INNER_TREES, ...createRingTrees()];

export const TREE_HEIGHT = 4;

export const VILLAGE_SOLIDS: readonly Solid[] = [
  ...VILLAGE_PLACES.map(
    ({ height, size, x, z }): Solid => ({ ...size, kind: 'box', top: height, x, z }),
  ),
  { cover: 0, kind: 'circle', radius: 0.2, top: 2.4, ...VILLAGE_SIGNPOST },
  ...VILLAGE_LAMPS.map(
    (lamp): Solid => ({ cover: 0, kind: 'circle', radius: 0.1, top: 2.3, ...lamp }),
  ),
  ...VILLAGE_TREES.map(
    ({ scale, x, z }): Solid => ({
      cover: 1.1 * scale,
      kind: 'circle',
      radius: 0.3 * scale,
      top: TREE_HEIGHT * scale,
      x,
      z,
    }),
  ),
];

/** `from`에서 0, `to`에서 1이 되도록 부드럽게 잇습니다. */
const ramp = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));

  return t * t * (3 - 2 * t);
};

/**
 * 땅의 높이를 정하는 식입니다. 입구, 사무실과 스튜디오, 갤러리가 세 층으로 올라가고, 바깥에는 언덕이 두릅니다.
 */
const shapeGround = (x: number, z: number) => {
  const terraces = 1.8 * ramp(13, 6, z) + 2.4 * ramp(-3, -12, z);
  const away = Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z);
  const hills = 6 + 3 * Math.sin(x * 0.11 + 1) + 2 * Math.cos(z * 0.13);
  // 남쪽 언덕은 낮춰, 뒤로 물러난 카메라가 땅에 묻히지 않게 합니다.
  const lift = 0.15 + 0.85 * ramp(14, -18, z);

  return terraces + ramp(VILLAGE_BOUNDS.radius + 1, 60, away) * hills * lift;
};

/** 땅을 그리는 격자입니다. 한 변의 절반(m)과 한 칸의 크기(m)입니다. */
export const GROUND_GRID = { half: 70, step: 1 } as const;

/** 격자 한 줄의 교차점 수입니다. */
export const GRID_LINE = (GROUND_GRID.half * 2) / GROUND_GRID.step + 1;

/** 격자의 교차점마다 정한 땅의 높이입니다. 북서쪽부터 동쪽으로 한 줄씩입니다. */
export const GROUND_HEIGHTS = Float32Array.from({ length: GRID_LINE * GRID_LINE }, (_, index) =>
  shapeGround(
    (index % GRID_LINE) * GROUND_GRID.step - GROUND_GRID.half,
    Math.floor(index / GRID_LINE) * GROUND_GRID.step - GROUND_GRID.half,
  ),
);

/**
 * 그 자리의 땅 높이입니다. 식이 아니라 화면에 그린 삼각형에서 구해, 발이 뜨거나 묻히지 않습니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param z 남쪽으로 간 거리입니다.
 * @returns 땅의 높이(m)입니다. 격자 밖에서는 가장자리의 높이입니다.
 */
export const heightAt = (x: number, z: number) => {
  const last = GRID_LINE - 1;
  const gridX = Math.min(last - 1e-6, Math.max(0, (x + GROUND_GRID.half) / GROUND_GRID.step));
  const gridZ = Math.min(last - 1e-6, Math.max(0, (z + GROUND_GRID.half) / GROUND_GRID.step));
  const column = Math.floor(gridX);
  const row = Math.floor(gridZ);
  const right = gridX - column;
  const down = gridZ - row;
  const at = (dx: number, dz: number) => GROUND_HEIGHTS[(row + dz) * GRID_LINE + column + dx];
  const origin = at(0, 0);
  const far = at(1, 1);

  // 칸마다 북서와 남동을 잇는 선으로 나뉜 두 삼각형입니다. `createGroundMesh`와 같아야 합니다.
  return right > down
    ? origin + (at(1, 0) - origin) * right + (far - at(1, 0)) * down
    : origin + (at(0, 1) - origin) * down + (far - at(0, 1)) * right;
};

/**
 * 막힌 것과 마을 끝에서 밀려난 자리입니다. 비스듬히 부딪히면 벽을 따라 미끄러집니다.
 *
 * @param spot 가려는 자리입니다.
 * @param radius 몸의 반지름입니다.
 * @returns 서 있을 수 있는 자리입니다.
 */
export const pushOut = ({ x, z }: Spot, radius: number): Spot => {
  const spot = { x, z };

  VILLAGE_SOLIDS.forEach(solid => {
    const deltaX = spot.x - solid.x;
    const deltaZ = spot.z - solid.z;

    if (solid.kind === 'circle') {
      const reach = solid.radius + radius;
      const distance = Math.hypot(deltaX, deltaZ);
      if (distance >= reach) return;
      const scale = reach / Math.max(distance, 1e-6);
      spot.x = solid.x + (distance > 0 ? deltaX * scale : reach);
      spot.z = solid.z + deltaZ * scale;
      return;
    }

    const overlapX = solid.halfX + radius - Math.abs(deltaX);
    const overlapZ = solid.halfZ + radius - Math.abs(deltaZ);
    if (overlapX <= 0 || overlapZ <= 0) return;
    if (overlapX < overlapZ) spot.x += overlapX * (Math.sign(deltaX) || 1);
    else spot.z += overlapZ * (Math.sign(deltaZ) || 1);
  });

  const awayX = spot.x - VILLAGE_BOUNDS.x;
  const awayZ = spot.z - VILLAGE_BOUNDS.z;
  const away = Math.hypot(awayX, awayZ);
  if (away > VILLAGE_BOUNDS.radius) {
    spot.x = VILLAGE_BOUNDS.x + (awayX / away) * VILLAGE_BOUNDS.radius;
    spot.z = VILLAGE_BOUNDS.z + (awayZ / away) * VILLAGE_BOUNDS.radius;
  }

  return spot;
};

/**
 * 그 점이 땅속이나 건물, 나뭇잎 속인지 확인합니다. 카메라를 그 앞으로 당길 때 씁니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param y 높이입니다.
 * @param z 남쪽으로 간 거리입니다.
 * @param margin 이만큼 가까워도 가린 것으로 봅니다.
 */
export const isCovered = (x: number, y: number, z: number, margin: number) => {
  if (y < heightAt(x, z) + margin) return true;

  return VILLAGE_SOLIDS.some(solid => {
    const isInside =
      solid.kind === 'circle'
        ? solid.cover > 0 && Math.hypot(x - solid.x, z - solid.z) < solid.cover + margin
        : Math.abs(x - solid.x) < solid.halfX + margin &&
          Math.abs(z - solid.z) < solid.halfZ + margin;

    return isInside && y < heightAt(solid.x, solid.z) + solid.top + margin;
  });
};
