import {
  CAMPFIRE,
  LEDGE_DEPTH,
  PHOTO_BOOTH,
  STUDIO_FLOOR,
  toPlace,
  VILLAGE_BOUNDS,
  VILLAGE_LEDGES,
  VILLAGE_PLACES,
  VILLAGE_PLAZA,
} from '@/widgets/village/model/village-map';
import { findRiver, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

/** 땅을 그리는 격자입니다. 한 변의 절반(m)과 한 칸의 크기(m)입니다. */
export const GROUND_GRID = { half: 56, step: 0.7 } as const;

/** 격자 한 줄의 교차점 수입니다. */
export const GRID_LINE = Math.round((GROUND_GRID.half * 2) / GROUND_GRID.step) + 1;

/** 물가의 경사입니다. 물 안쪽부터 둑까지 같은 비탈을 유지해 격자 사이에서도 수면과 만나게 합니다. */
const BANK = { height: 0.55, slope: 0.46, inner: 0.78, outer: 2, reach: 6 } as const;
/** 무릎이 잠기는 깊이(m)입니다. */
const RIVER_DEPTH = 0.27;
/** 건물과 광장 둘레를 고르는 폭(m)입니다. */
const PAD = { flat: 1.1, fade: 2.6 } as const;
const PADS = [
  ...VILLAGE_PLACES,
  { ...PHOTO_BOOTH, turn: 0, floor: VILLAGE_PLAZA.floor, size: PHOTO_BOOTH },
  { ...CAMPFIRE, turn: 0, floor: STUDIO_FLOOR, size: { halfX: 1.25, halfZ: 0.75 } },
];

/** `from`에서 0, `to`에서 1이 되도록 부드럽게 잇습니다. */
const ramp = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));

  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** 손대지 않은 땅입니다. 북쪽으로 갈수록 높고, 곳곳이 완만하게 오르내립니다. */
const shapeWild = ({ x, z }: Spot) => {
  const north = 0.7 + 2.8 * ramp(-7, -16, z);
  // 갈림길에서 서쪽으로 돌아갈 때부터 천천히 올라, 문 앞에서는 평탄해집니다.
  const studio = ramp(-9, -19, x) * ramp(9, 0, z) * ramp(-12, -5, z);
  const slope = mix(north, STUDIO_FLOOR, studio);
  const swell =
    0.42 * Math.sin(x * 0.31 + 0.6) * Math.cos(z * 0.27 - 0.4) +
    0.2 * Math.sin(x * 0.62 - z * 0.45 + 2);
  const away = Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z);
  const hills = 6 + 3 * Math.sin(x * 0.11 + 1) + 2 * Math.cos(z * 0.13);
  // 남쪽 언덕은 낮춰, 뒤로 물러난 카메라가 땅에 묻히지 않게 합니다.
  const lift = 0.2 + 0.8 * ramp(14, -18, z);

  return slope + swell * (1 - studio) + ramp(VILLAGE_BOUNDS.radius + 1, 50, away) * hills * lift;
};

/**
 * 갤러리 언덕을 층지게 깎습니다. 돌을 쌓은 자리에서는 격자 한 칸 만에 오르고, 양 끝을 벗어나면 비탈로 풀립니다.
 */
const shapeLedges = ({ x, z }: Spot, height: number) => {
  const [first] = VILLAGE_LEDGES;
  let tier: number = first.base;
  let beyond = 0;
  VILLAGE_LEDGES.forEach(({ base, front, halfX, top, x: centerX }, index) => {
    const past = Math.max(0, Math.abs(x - centerX) - halfX - GROUND_GRID.step);
    if (index === 0) beyond = past;
    const middle = front - LEDGE_DEPTH / 2;
    const half = Math.min(3, GROUND_GRID.step / 2 + past * 1.1);
    tier += (top - base) * ramp(middle + half, middle - half, z);
  });
  const amount =
    (1 - ramp(0, 5, beyond)) *
    (1 - ramp(first.front + 1.2, first.front + 3.9, z)) *
    ramp(-18, -15.6, z);

  return mix(height, tier, amount);
};

/**
 * 땅의 높이를 정하는 식입니다. 손대지 않은 땅에 강가를 낮추고, 건물 자리를 고른 뒤, 강바닥을 팝니다.
 */
const shapeGround = (x: number, z: number) => {
  const river = findRiver({ x, z });
  const fromWater = river.distance - VILLAGE_RIVER.halfWidth;
  const bank = river.level + BANK.height;
  let height = mix(bank, shapeWild({ x, z }), ramp(BANK.outer, BANK.reach, fromWater));

  PADS.forEach(pad => {
    const { floor, size } = pad;
    const local = toPlace(pad, { x, z });
    const away = Math.hypot(
      Math.max(0, Math.abs(local.x) - size.halfX),
      Math.max(0, Math.abs(local.z) - size.halfZ),
    );
    height = mix(floor, height, ramp(PAD.flat, PAD.fade, away));
  });
  const fromPlaza = Math.hypot(x - VILLAGE_PLAZA.x, z - VILLAGE_PLAZA.z) - VILLAGE_PLAZA.radius;
  height = mix(VILLAGE_PLAZA.floor, height, ramp(0, PAD.fade, fromPlaza));

  height = shapeLedges({ x, z }, height);

  // 굽은 곳에서 삼각형 보간으로 둑이 조금 튀어나와도 물길을 가리지 않도록 5cm 여유를 둡니다.
  const shore = river.level + Math.max(-RIVER_DEPTH, (fromWater - 0.05) * BANK.slope);
  return mix(shore, height, ramp(BANK.inner, BANK.outer, fromWater));
};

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
