/* @vitest-environment node */

import { Vec3 } from 'playcanvas';
import { describe, expect, it } from 'vitest';

import { fieldstone } from '@/widgets/village/model/playcanvas/fieldstone';

describe('강가와 풀밭의 자연석', () => {
  it('돌은 종류가 달라도 원점 둘레의 단위 반경에 맞고, 모든 면과 법선은 바깥을 향해야 한다', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { positions, normals, indices } = fieldstone(seed);
      const vertices = indices.map(index => {
        const point = new Vec3().fromArray(positions, index * 3);
        const normal = new Vec3().fromArray(normals, index * 3);
        expect(point.dot(normal)).toBeGreaterThan(0);
        return point;
      });
      expect(Math.max(...vertices.map(point => point.length()))).toBeCloseTo(1);
      for (let i = 0; i < vertices.length; i += 3) {
        const [a, b, c] = vertices.slice(i, i + 3);
        const facing = new Vec3().cross(b.clone().sub(a), c.clone().sub(a));
        expect(facing.dot(a)).toBeGreaterThan(0);
      }
    }
  });

  it('돌의 명암은 면이 바뀌어도 같은 자리에서 이어지고 윗부분이 아래보다 밝아야 한다', () => {
    const { positions, shades = [] } = fieldstone(1);
    expect(shades).toHaveLength(positions.length / 3);
    expect(shades.every(value => Number.isFinite(value) && value > 0)).toBe(true);

    const seen = new Map<string, number>();
    const upper: number[] = [];
    const lower: number[] = [];
    shades.forEach((shade, i) => {
      const point = positions.slice(i * 3, i * 3 + 3);
      const key = point.join(',');
      const previous = seen.get(key);
      if (previous !== undefined) return expect(shade).toBeCloseTo(previous, 6);
      seen.set(key, shade);
      (point[1] > 0 ? upper : lower).push(shade);
    });
    /** 면 경계의 중복 정점을 한 번씩만 세어 밝기를 비교합니다. */
    const mean = (values: number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean(upper)).toBeGreaterThan(mean(lower));
  });

  it('같은 번호는 메시를 재사용하고 서로 다른 윤곽의 돌을 제공해야 한다', () => {
    expect(fieldstone(1)).toBe(fieldstone(1));
    expect(fieldstone(1).positions).not.toEqual(fieldstone(2).positions);
  });
});
