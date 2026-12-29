/* @vitest-environment node */

import { cutFloor } from '@/entities/walker/model/playcanvas/room-floor';
import { cutFront, lathe } from '@/entities/walker/model/playcanvas/room-shapes';

const DOORWAY = { from: 3, halfX: 0.5, to: 4, x: 0 };
/** 반지름 6인 둥근 바닥입니다. */
const disc = lathe(
  [
    [6, 0],
    [0, 0],
  ],
  120,
);

type Floor = Pick<ReturnType<typeof cutFront>, 'indices' | 'positions'>;

/** 삼각형이 쓰는 점만 꺼냅니다. */
const pointsOf = ({ indices, positions }: Floor) =>
  indices.map(index => ({ x: positions[index * 3], z: positions[index * 3 + 2] }));

/** 위에서 본 넓이입니다. 뒤집힌 삼각형은 빼므로, 뒤집힌 면이 있으면 줄어듭니다. */
const areaOf = (floor: Floor) => {
  const points = pointsOf(floor);
  let area = 0;
  for (let index = 0; index < points.length; index += 3) {
    const [a, b, c] = points.slice(index, index + 3);
    area += ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) / 2;
  }

  return area;
};

describe('cutFront', () => {
  it('바닥을 앞에서 자르면, 선 앞에는 남는 것이 없고 뒤쪽 넓이는 그대로여야 한다', () => {
    const cut = cutFront(disc, 3);
    // 반지름 6인 원에서 가운데로부터 3m 앞을 잘라 낸 활꼴의 넓이입니다.
    const segment = 36 * Math.acos(0.5) - 3 * Math.sqrt(27);

    expect(Math.max(...pointsOf(cut).map(({ z }) => z))).toBeCloseTo(3);
    expect(areaOf(cut)).toBeCloseTo(areaOf(disc) - segment, 0);
  });
});

describe('cutFloor', () => {
  it('문간을 남기고 자르면, 선 앞에는 문간의 네모만 있어야 한다', () => {
    const floor = cutFloor(disc, DOORWAY);
    const ahead = pointsOf(floor).filter(({ z }) => z > 3 + 1e-6);

    expect(ahead.length).toBeGreaterThan(0);
    expect(ahead.every(({ x, z }) => Math.abs(x) <= 0.5 && z <= 4)).toBe(true);
    expect(areaOf(floor) - areaOf(cutFront(disc, 3))).toBeCloseTo(1);
  });
});
