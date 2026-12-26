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
export const besideRiver = ({ flow, x, z }: (typeof RIVERSIDE)[number], side: number): Spot => ({
  x: x + flow.z * side,
  z: z - flow.x * side,
});

/** 강가와 물 가운데의 돌입니다. `size`는 반지름(m)입니다. */
export const RIVER_ROCKS = RIVERSIDE.filter(({ index }) => scatter(index, 2) > 0.45).map(point => {
  const { index, level } = point;
  const edge = scatter(index, 1) > 0.5 ? 1 : -1;
  // 셋 중 하나는 물 가운데에 드러난 바위입니다.
  const away = index % 3 === 0 ? 0.45 : 1 + scatter(index, 4) * 0.2;

  return {
    ...besideRiver(point, edge * VILLAGE_RIVER.halfWidth * away),
    index,
    level,
    size: 0.2 + scatter(index, 3) * 0.32,
  };
});
