/** 땅 위의 한 자리입니다. 단위는 미터이고, x는 동쪽, z는 남쪽입니다. 캐릭터의 키는 1.4m입니다. */
export type Spot = { x: number; z: number };

/** 강입니다. 북서쪽 언덕에서 내려와 광장을 감싸고 남동쪽으로 빠집니다. */
export const VILLAGE_RIVER = {
  /** 물이 시작하는 높이와 빠지는 높이(m)입니다. */
  levels: [0.7, -0.75],
  points: [
    [-54, -20],
    [-38, -15],
    [-26, -11.5],
    [-15, -6],
    [-6, -6.4],
    [2, -4.6],
    [8.6, -1.6],
    [11.2, 4.4],
    [10.6, 11],
    [14, 19],
    [23, 27],
    [34, 38],
    [44, 56],
  ],
  /** 물이 보이는 폭의 절반입니다. */
  halfWidth: 1.9,
} as const satisfies {
  halfWidth: number;
  levels: readonly [number, number];
  points: readonly (readonly [number, number])[];
};

/** 수면 끝을 둑 안쪽에 묻어, 지형 격자와 강의 곡선 사이가 벌어지지 않게 합니다. */
export const WATER_MESH_HALF_WIDTH = VILLAGE_RIVER.halfWidth + 0.24;

type RiverPoint = Spot & {
  /** 물의 높이(m)입니다. */
  level: number;
  /** 흐르는 방향입니다. 길이는 1입니다. */
  flow: Spot;
  /** 시작한 곳에서 흘러온 거리(m)입니다. */
  travelled: number;
};

const STEPS_PER_SPAN = 10;

/** 적어 둔 점을 모두 지나는 부드러운 곡선(캣멀롬)입니다. */
const traceCurve = (): Spot[] => {
  const { points } = VILLAGE_RIVER;
  const at = (index: number) => points[Math.min(points.length - 1, Math.max(0, index))];
  const blend = (index: number, axis: 0 | 1, t: number) => {
    const [before, from, to, after] = [-1, 0, 1, 2].map(offset => at(index + offset)[axis]);

    return (
      0.5 *
      (2 * from +
        (to - before) * t +
        (2 * before - 5 * from + 4 * to - after) * t ** 2 +
        (3 * from - before - 3 * to + after) * t ** 3)
    );
  };
  const curve = points.slice(0, -1).flatMap((_, index) =>
    Array.from({ length: STEPS_PER_SPAN }, (__, step) => ({
      x: blend(index, 0, step / STEPS_PER_SPAN),
      z: blend(index, 1, step / STEPS_PER_SPAN),
    })),
  );
  const [x, z] = at(points.length - 1);

  return [...curve, { x, z }];
};

/** 강의 가운데 선입니다. 물을 그리고, 땅을 파고, 막는 자리를 정하는 데 함께 씁니다. */
export const RIVER_LINE: readonly RiverPoint[] = (() => {
  const curve = traceCurve();
  let travelled = 0;
  const distances = curve.map((point, index) => {
    const previous = curve[index - 1];
    if (previous) travelled += Math.hypot(point.x - previous.x, point.z - previous.z);

    return travelled;
  });
  const [from, to] = VILLAGE_RIVER.levels;

  return curve.map((point, index) => {
    const before = curve[Math.max(0, index - 1)];
    const after = curve[Math.min(curve.length - 1, index + 1)];
    const length = Math.hypot(after.x - before.x, after.z - before.z);

    return {
      ...point,
      flow: { x: (after.x - before.x) / length, z: (after.z - before.z) / length },
      level: from + ((to - from) * distances[index]) / travelled,
      travelled: distances[index],
    };
  });
})();

/**
 * 그 자리에서 가장 가까운 강의 가운데를 찾습니다.
 *
 * @param spot 땅 위의 자리입니다.
 * @returns 가운데까지의 거리, 그곳의 물 높이, 가운데 자리입니다.
 */
export const findRiver = ({ x, z }: Spot) => {
  const nearest = { distance: Number.POSITIVE_INFINITY, level: 0, x: 0, z: 0 };

  // 지형의 모든 꼭짓점에서 선분을 훑습니다. 실제 거리는 가장 가까운 점 하나만 구합니다.
  let bestSquared = Number.POSITIVE_INFINITY;
  for (let index = 1; index < RIVER_LINE.length; index += 1) {
    const from = RIVER_LINE[index - 1];
    const to = RIVER_LINE[index];
    const spanX = to.x - from.x;
    const spanZ = to.z - from.z;
    const along = ((x - from.x) * spanX + (z - from.z) * spanZ) / (spanX ** 2 + spanZ ** 2);
    const t = Math.min(1, Math.max(0, along));
    const centerX = from.x + spanX * t;
    const centerZ = from.z + spanZ * t;
    const squared = (x - centerX) ** 2 + (z - centerZ) ** 2;
    if (squared >= bestSquared) continue;
    bestSquared = squared;
    nearest.level = from.level + (to.level - from.level) * t;
    nearest.x = centerX;
    nearest.z = centerZ;
  }

  nearest.distance = Math.sqrt(bestSquared);
  return nearest;
};
