/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { CLOSE_CROWN, DISTANT_CROWN } from '@/widgets/village/model/playcanvas/tree-crown';

/** 나뭇잎 덩어리가 한 축에서 차지하는 폭을 로컬 좌표로 구합니다. */
const span = (positions: number[], axis: number) => {
  const values = positions.filter((_, index) => index % 3 === axis);
  return Math.max(...values) - Math.min(...values);
};

describe('나뭇잎 덩어리', () => {
  const crowns = [
    { distance: '가까운', mesh: CLOSE_CROWN },
    { distance: '먼', mesh: DISTANT_CROWN },
  ];

  it.each(crowns)(
    '$distance 나무는 잎 끝까지 반경 1.06 안에서 입체를 이루고 유효한 법선과 삼각형을 가져야 한다',
    ({ mesh: { positions, normals, indices } }) => {
      const count = positions.length / 3;
      expect(Number.isInteger(count)).toBe(true);
      expect(normals).toHaveLength(positions.length);
      expect(normals.every(Number.isFinite)).toBe(true);
      expect(indices.length).toBeGreaterThan(0);
      expect(indices.length % 3).toBe(0);
      expect(indices.every(i => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);
      for (const axis of [0, 1, 2]) expect(span(positions, axis)).toBeGreaterThan(0);
      let radius = 0;
      for (let i = 0; i < positions.length; i += 3) {
        radius = Math.max(radius, Math.hypot(positions[i], positions[i + 1], positions[i + 2]));
      }
      expect(radius).toBeLessThanOrEqual(1.06);
    },
  );

  it.each(crowns)(
    '$distance 나무는 잎의 중심이 가장자리보다 반경의 9% 넘게 솟지 않아야 한다',
    ({ mesh }) => {
      const { positions, indices } = mesh;
      const radii: number[] = [];
      for (let i = 0; i < positions.length; i += 3) {
        radii.push(Math.hypot(positions[i], positions[i + 1], positions[i + 2]));
      }
      let rise = 0;
      for (let i = 0; i < indices.length; i += 3) {
        const triangle = indices.slice(i, i + 3).map(index => radii[index]);
        rise = Math.max(rise, Math.max(...triangle) - Math.min(...triangle));
      }
      expect(rise).toBeLessThanOrEqual(0.09);
    },
  );

  it('먼 나무는 가까운 나무보다 적은 삼각형으로 그려야 한다', () => {
    expect(DISTANT_CROWN.indices.length).toBeLessThan(CLOSE_CROWN.indices.length);
  });

  it.each(crowns)(
    '$distance 나무의 잎은 속과 끝의 밝기가 다르고 정점마다 명암이 있어야 한다',
    ({ mesh }) => {
      expect(mesh.shades).toHaveLength(mesh.positions.length / 3);
      expect(mesh.shades.every(shade => shade > 0 && Number.isFinite(shade))).toBe(true);
      expect(Math.min(...mesh.shades)).toBeLessThan(1);
      expect(Math.max(...mesh.shades)).toBeGreaterThan(1);
    },
  );

  it('가까운 나무는 한 덩이에 작은 겉잎이 100장 이상이면서 삼각형 380개를 넘지 않아야 한다', () => {
    const { indices } = CLOSE_CROWN;
    // 삼각형 순서와 관계없이 정점을 공유하는 면을 한 장으로 셉니다.
    const patch = new Map<number, Set<number>>();
    for (let i = 0; i < indices.length; i += 3) {
      const face = indices.slice(i, i + 3);
      const shared = new Set(face.flatMap(index => [...(patch.get(index) ?? [index])]));
      shared.forEach(index => patch.set(index, shared));
    }
    expect(new Set(patch.values()).size).toBeGreaterThan(100);
    expect(indices.length / 3).toBeLessThanOrEqual(380);
  });

  it('언덕의 나무와 관목이 공유하는 먼 잎 덩이는 삼각형 160개를 넘지 않아야 한다', () => {
    expect(DISTANT_CROWN.indices.length / 3).toBeLessThanOrEqual(160);
  });
});
