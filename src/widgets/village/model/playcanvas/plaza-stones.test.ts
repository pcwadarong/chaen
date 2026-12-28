/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { createPlazaStones } from '@/widgets/village/model/playcanvas/plaza-stones';
import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_PLAZA, VILLAGE_SPAWN } from '@/widgets/village/model/village-map';

describe('광장 돌바닥', () => {
  const { colors, indices, normals, positions } = createPlazaStones();

  it('한 돌의 윗면에도 옅은 색 변화가 있고 광장을 다시 그려도 같은 무늬가 남아야 한다', () => {
    // 줄눈이나 깎인 모서리를 건너는 색 차이는 제외합니다.
    let hasVariation = false;
    for (let i = 0; i < indices.length; i += 3) {
      const face = indices.slice(i, i + 3);
      if (face.some(v => normals[v * 3 + 1] < 0.99 || positions[v * 3 + 1] < VILLAGE_PLAZA.floor))
        continue;
      if (face.some(v => colors[v * 4 + 1] !== colors[face[0] * 4 + 1])) {
        hasVariation = true;
        break;
      }
    }
    expect(hasVariation).toBe(true);
    expect(createPlazaStones().colors).toEqual(colors);
  });

  it('바깥 둘레를 제외한 모든 모서리는 이웃 면과 이어지고 줄눈은 지면보다 낮아야 한다', () => {
    const edges = new Map<number, number>();
    const count = positions.length / 3;
    for (let i = 0; i < indices.length; i += 1) {
      const a = indices[i];
      const b = indices[i % 3 === 2 ? i - 2 : i + 1];
      const key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const { radius, x, z, floor } = VILLAGE_PLAZA;
    const onRim = (i: number) =>
      Math.hypot(positions[3 * i] - x, positions[3 * i + 2] - z) > radius - 0.001;
    const open = [...edges].filter(([, uses]) => uses !== 2);
    expect(
      open.every(
        ([key, uses]) => uses === 1 && onRim(Math.floor(key / count)) && onRim(key % count),
      ),
    ).toBe(true);
    expect(positions.some((y, i) => i % 3 === 1 && y < floor && !onRim((i - 1) / 3))).toBe(true);
  });

  it('광장 중심에서 사방으로 가장자리까지 닿고 걸을 때 지면보다 10cm 넘게 솟지 않아야 한다', () => {
    const { radius, x, z } = VILLAGE_PLAZA;
    const reach = [-Infinity, -Infinity, -Infinity, -Infinity];
    let rise = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const dx = positions[i] - x;
      const dz = positions[i + 2] - z;
      [dx, -dx, dz, -dz].forEach((distance, side) => {
        reach[side] = Math.max(reach[side], distance);
      });
      rise = Math.max(rise, positions[i + 1] - heightAt(positions[i], positions[i + 2]));
    }
    expect(reach.every(distance => Math.abs(distance - radius) <= 0.2)).toBe(true);
    expect(rise).toBeLessThanOrEqual(0.1);
  });

  it('삼각형은 유효한 꼭짓점을 잇고 윗면은 위를 향하며 출발점 부근에서 발밑과 3cm 이내로 맞아야 한다', () => {
    const count = positions.length / 3;
    expect(Number.isInteger(count)).toBe(true);
    expect(normals).toHaveLength(positions.length);
    expect(colors).toHaveLength(count * 4);
    expect(indices.length % 3).toBe(0);
    expect(indices.every(i => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);

    let hasSpawnSurface = false;
    let inverted = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices.slice(i, i + 3).map(index => index * 3);
      const up =
        (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
        (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
      if (up <= 0) inverted += 1;
      if ([a, b, c].some(v => normals[v + 1] < 0.9)) continue;
      const x = (positions[a] + positions[b] + positions[c]) / 3;
      const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
      const y = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
      if (Math.hypot(x - VILLAGE_SPAWN.x, z - VILLAGE_SPAWN.z) < 0.5)
        hasSpawnSurface ||= Math.abs(y - heightAt(x, z)) <= 0.03;
    }
    expect(inverted).toBe(0);
    expect(hasSpawnSurface).toBe(true);
  });
});
