/* @vitest-environment node */
import { describe, expect, it } from 'vitest';

import {
  addWaterLilies,
  LILY_PAD,
  LILY_PETAL,
} from '@/widgets/village/model/playcanvas/water-lily';
import { findRiver, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { RIVERSIDE, scatter } from '@/widgets/village/model/village-rocks';

describe('시냇물에 뜬 수련', () => {
  it('잎 가장자리의 갈라진 틈은 열려 있고 잎몸은 원래 반경 안에 머물러야 한다', () => {
    const { positions, indices } = LILY_PAD;
    const heights = positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...heights)).toBeLessThan(0);
    expect(Math.max(...heights)).toBeGreaterThan(0);
    for (let i = 0; i < positions.length; i += 3) {
      expect(Math.hypot(positions[i], positions[i + 2])).toBeLessThanOrEqual(1.00001);
    }
    // +Z 방향의 틈을 가로지르는 면은 물을 가리므로 없어야 합니다.
    for (let i = 0; i < indices.length; i += 3) {
      const face = indices.slice(i, i + 3);
      const xs = face.map(j => positions[3 * j]);
      if (Math.min(...xs) < 0 && Math.max(...xs) > 0)
        expect(Math.max(...face.map(j => positions[3 * j + 2]))).toBeLessThan(0.25);
    }
  });

  it('강이 휘고 수위가 낮아져도 두 잎은 각각 수면에 닿고 강둑에서 떨어져 있어야 한다', () => {
    for (const point of RIVERSIDE.filter(p => p.index % 3 === 1)) {
      let pads = 0;
      addWaterLilies(
        (shape, { at, scale }) => {
          if (shape !== LILY_PAD || !at || !scale || typeof scale === 'number') return;
          const [x, y, z] = at;
          const water = findRiver({ x, z });
          expect(water.distance + Math.max(scale[0], scale[2])).toBeLessThan(
            VILLAGE_RIVER.halfWidth,
          );
          expect(y).toBeCloseTo(water.level, 3);
          pads++;
        },
        point,
        scatter(point.index, 14) > 0.5 ? 1 : -1,
      );
      expect(pads).toBe(2);
    }
  });

  it('꽃잎은 가운데가 오목하고 끝으로 갈수록 좁아지며 양쪽에서 보여야 한다', () => {
    const { positions, indices } = LILY_PETAL;
    const points = Array.from({ length: positions.length / 3 }, (_, i) =>
      positions.slice(i * 3, i * 3 + 3),
    );
    const widest = points.reduce((a, b) => (b[0] > a[0] ? b : a));
    const middle = points.find(([x, , z]) => x === 0 && z === widest[2]);
    expect(middle?.[1]).toBeLessThan(widest[1]);
    const tip = points.reduce((a, b) => (b[2] > a[2] ? b : a));
    expect(tip[0]).toBe(0);
    expect(tip[1]).toBeGreaterThan(widest[1]);
    let signedArea = 0,
      area = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3).map(j => points[j]);
      const cross = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
      signedArea += cross;
      area += Math.abs(cross);
    }
    expect(area).toBeGreaterThan(0);
    expect(signedArea).toBeCloseTo(0);
  });
});
