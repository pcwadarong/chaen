/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { GARDEN_LEAF } from '@/widgets/village/model/playcanvas/garden-leaf';

describe('화단 잎', () => {
  const { positions, normals, indices, shades } = GARDEN_LEAF;
  const count = positions.length / 3;

  it('원점에서 앞으로 자라며 가운데가 솟고 끝은 가늘어지면서 아래로 휘어야 한다', () => {
    const points = Array.from({ length: count }, (_, i) => positions.slice(i * 3, i * 3 + 3));
    expect(points).toContainEqual([0, 0, 0]);
    const length = Math.max(...points.map(([, , z]) => z));
    expect(length).toBeGreaterThan(0);
    const tip = points.filter(([, , z]) => z === length);
    const middle = points.filter(([, , z]) => z > 0 && z < length);
    /** 같은 구간에서 가장 높은 점과 좌우로 벌어진 폭을 잽니다. */
    const profile = (section: number[][]) => {
      const xs = section.map(([x]) => x);
      return {
        height: Math.max(...section.map(([, y]) => y)),
        width: Math.max(...xs) - Math.min(...xs),
      };
    };
    expect(profile(middle).height).toBeGreaterThan(Math.max(0, profile(tip).height));
    expect(profile(middle).width).toBeGreaterThan(profile(tip).width);
  });

  it('정점마다 유한한 좌표와 법선, 명암이 있고 위아래에서 같은 넓이의 잎이 보여야 한다', () => {
    expect(Number.isInteger(count)).toBe(true);
    expect(normals).toHaveLength(positions.length);
    expect(shades).toHaveLength(count);
    expect([positions, normals, shades].every(values => values.every(Number.isFinite))).toBe(true);
    expect(indices.length % 3).toBe(0);
    expect(indices.every(i => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);

    // 위에서 내려다본 삼각형의 부호로 앞면과 뒷면을 구분합니다.
    let front = 0;
    let back = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3).map(index => index * 3);
      const area =
        (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
        (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
      if (area > 0) front += area;
      else back -= area;
    }
    expect(front).toBeGreaterThan(0);
    expect(back).toBeCloseTo(front, 5);
  });
});
