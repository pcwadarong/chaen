import { VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import { VILLAGE_BOUNDS } from '@/widgets/village/model/village-map';
import { RIVER_LINE, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

/** 번호마다 늘 같은, 0과 1 사이의 값입니다. */
export const scatter = (index: number, seed: number) => {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;

  return value - Math.floor(value);
};

/** 걸어서 갈 수 있는 강가입니다. 다리 밑은 비우고, 먼 강가는 안개에 묻혀 보이지 않아 뺍니다. */
export const RIVERSIDE = RIVER_LINE.map((point, index) => ({ ...point, index })).filter(
  ({ x, z }) =>
    !VILLAGE_BRIDGES.some(
      bridge => Math.hypot(bridge.x - x, bridge.z - z) < bridge.halfWidth + 1.6,
    ) && Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) <= VILLAGE_BOUNDS.radius + 6,
);

/** 강가에서 옆으로 벗어난 자리입니다. */
export const besideRiver = ({ flow, x, z }: (typeof RIVER_LINE)[number], side: number): Spot => ({
  x: x + flow.z * side,
  z: z - flow.x * side,
});

/** 물길을 따라 실제 거리로 무리 사이에 여백을 둡니다. 굽이마다 강의 표본 간격이 다릅니다. */
const patches = (seed: number) => {
  let last = -Infinity;
  return RIVERSIDE.filter(({ index, travelled }) => {
    if (travelled - last < 1.2 + scatter(index, seed) * 2.65) return false;
    last = travelled;
    return true;
  });
};

/** 큰 돌의 양옆과 둑 쪽에 크기가 다른 조약돌을 모읍니다. 물 한가운데는 두세 개만 남깁니다. */
export const RIVER_ROCKS = patches(2).flatMap(point => {
  const { index, level, flow } = point;
  const edge = scatter(index, 1) > 0.5 ? 1 : -1;
  const isBank = scatter(index, 12) > 0.16;
  // 양쪽 물가의 연잎을 비켜 물속 돌은 중앙에 둡니다.
  const across = isBank ? VILLAGE_RIVER.halfWidth + scatter(index, 4) * 0.28 : 0;
  const size = 0.32 + scatter(index, 3) * 0.18;
  const sign = scatter(index, 9) > 0.5 ? 1 : -1;
  const count = 2 + Math.floor(scatter(index, 8) * (isBank ? 3 : 2));
  return Array.from({ length: count }, (_, i) => {
    const along = [0, 1.33, -1.22, 0.45][i] * size * sign;
    const outward = [0, 0.3, -0.57, 1.24][i] * size;
    const center = besideRiver(point, edge * (across + outward));
    return {
      x: center.x + flow.x * along,
      z: center.z + flow.z * along,
      index: index * 4 + i,
      isBank,
      isPebble: i > 0,
      level,
      size: size * [1, 0.58, 0.44, 0.33][i],
    };
  });
});

/** 부들은 물길 방향으로 넓게, 둑 안팎으로 좁게 모읍니다. 잎 끝도 물에 닿지 않게 물립니다. */
export const CATTAILS = patches(6).flatMap(point => {
  const { index, level, flow } = point;
  const side = scatter(index, 1) > 0.5 ? -1 : 1;
  const count = 2 + Math.floor(scatter(index, 17) * 4);
  return Array.from({ length: count }, (_, i) => {
    const seed = index * 11 + i * 2;
    const along = (i - (count - 1) / 2) * 0.23;
    const away = VILLAGE_RIVER.halfWidth + 0.56 + scatter(seed, 19) * 0.33;
    const root = besideRiver(point, side * away);
    return {
      x: root.x + flow.x * along,
      z: root.z + flow.z * along,
      angle: i * 2.4 + index,
      level,
      seed,
    };
  });
});
