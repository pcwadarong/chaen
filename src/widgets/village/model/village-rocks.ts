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

/** 강가와 물 가운데의 돌입니다. `size`는 반지름(m)입니다. */
export const RIVER_ROCKS = RIVERSIDE.filter(({ index }) => scatter(index, 2) > 0.45).map(point => {
  const { index, level } = point;
  const edge = scatter(index, 1) > 0.5 ? 1 : -1;
  // 셋 중 하나는 물 가운데에 드러난 바위입니다.
  const isBank = index % 3 !== 0;
  const away = isBank ? 1 + scatter(index, 4) * 0.2 : 0.45;

  return {
    ...besideRiver(point, edge * VILLAGE_RIVER.halfWidth * away),
    index,
    isBank,
    level,
    size: 0.2 + scatter(index, 3) * 0.32,
  };
});

/** 물 쪽으로 휜 잎도 강에 닿지 않도록 잎의 길이와 포기 반경을 합친 만큼 둑으로 물립니다.
 * 밑동 이끼를 그리는 위치와 줄기를 심는 위치가 항상 일치하도록 한 번만 계산합니다. */
export const CATTAILS = RIVERSIDE.filter(({ index }) => scatter(index, 6) > 0.6).flatMap(point => {
  const { index, level } = point;
  const side = scatter(index, 1) > 0.5 ? -1 : 1;
  const root = besideRiver(point, side * (VILLAGE_RIVER.halfWidth + 0.68));
  return [0, 1, 2].map(i => {
    const angle = i * 2.4 + index;
    return {
      x: root.x + Math.sin(angle) * 0.176,
      z: root.z + Math.cos(angle) * 0.176,
      angle,
      level,
      seed: index * 7 + i * 2,
    };
  });
});
