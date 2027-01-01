/* @vitest-environment node */
import { Vec3 } from 'playcanvas';
import { describe, expect, it } from 'vitest';

import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  encodeSurface,
  type Surface,
  SURFACE_STRIDE,
} from '@/entities/walker/model/playcanvas/surface';
import { addFirepit } from '@/widgets/village/model/playcanvas/firepit';
import { addVillageProps } from '@/widgets/village/model/playcanvas/village-props';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMP_LOGS, CAMPFIRE, PHOTO_BOOTH } from '@/widgets/village/model/village-map';

const solid = createShapeData();
const light = createShapeData();
addVillageProps(solid.add, light.add);

/** 지정한 소품의 중심 근처에서 바닥을 기준으로 잰 꼭짓점 높이입니다. */
const heights = (
  { x, z }: { x: number; z: number },
  radius: number,
  batch = solid,
  surface?: Surface,
) => {
  const { positions, colors } = batch.data;
  const y = heightAt(x, z);
  const values: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    if (surface) {
      const code = colors[(i / 3) * 4 + 3];
      if (code - (code % SURFACE_STRIDE) !== encodeSurface(surface)) continue;
    }
    if (Math.hypot(positions[i] - x, positions[i + 2] - z) <= radius)
      values.push(positions[i + 1] - y);
  }
  return values;
};

describe('마을 야외 소품', () => {
  it('포토부스의 바닥과 간판은 지면과 카메라 가림 경계에 각각 닿아야 한다', () => {
    const booth = heights(PHOTO_BOOTH, Math.hypot(PHOTO_BOOTH.halfX, PHOTO_BOOTH.halfZ));
    expect(Math.min(...booth)).toBeLessThanOrEqual(0);
    expect(Math.max(...booth)).toBeCloseTo(PHOTO_BOOTH.top);
  });

  it('모닥불을 두른 통나무는 바닥에 닿고 윗면은 마을 벤치와 높이가 같아야 한다', () => {
    for (const log of CAMP_LOGS) {
      const ends = heights(log, 0.9);
      expect(ends.some(value => Math.abs(value) < 1e-5)).toBe(true);
      expect(Math.max(...ends)).toBeCloseTo(SEAT_HEIGHT);
    }
  });

  it('앉는 통나무는 엉덩이를 받치는 평평한 면이 있어야 한다', () => {
    for (const { x, z, turn } of CAMP_LOGS) {
      const { positions } = solid.data;
      const across: number[] = [];
      const angle = (turn * Math.PI) / 180;
      for (let i = 0; i < positions.length; i += 3) {
        const dx = positions[i] - x,
          dz = positions[i + 2] - z;
        if (
          Math.hypot(dx, dz) > 0.9 ||
          Math.abs(positions[i + 1] - heightAt(x, z) - SEAT_HEIGHT) > 1e-5
        )
          continue;
        across.push(dx * Math.sin(angle) + dz * Math.cos(angle));
      }
      expect(Math.max(...across) - Math.min(...across)).toBeGreaterThan(0.18);
    }
  });

  it('양쪽 통나무의 잘린 단면은 각각 충돌 범위 끝까지 이어져야 한다', () => {
    for (const { x, z, turn } of CAMP_LOGS) {
      const angle = (turn * Math.PI) / 180;
      for (const end of [-0.825, 0.825]) {
        const center = { x: x + end * Math.cos(angle), z: z - end * Math.sin(angle) };
        const cut = heights(center, 0.04, solid);
        expect(cut.some(value => Math.abs(value - SEAT_HEIGHT / 2) < 0.01)).toBe(true);
      }
    }
  });

  it('서로 다른 통나무 벤치의 잘린 단면에는 같은 나이테 무늬가 반복되지 않아야 한다', () => {
    const cuts: number[][] = [];
    addFirepit(({ positions }, { at, surface }) => {
      if (surface || !at || !CAMP_LOGS.some(log => log.x === at[0] && log.z === at[2])) return;
      for (const side of [-1, 1]) {
        const points: number[] = [];
        for (let i = 0; i < positions.length; i += 3) {
          if (positions[i + 1] * side > 0) points.push(positions[i], positions[i + 2]);
        }
        cuts.push(points);
      }
    }, createShapeData().add);
    expect(cuts).toHaveLength(CAMP_LOGS.length * 2);
    expect(new Set(cuts.map(points => points.join(','))).size).toBe(cuts.length);
  });

  it('화덕에 쓰는 목재는 껍질과 절단면 모두 칠하지 않은 나무 마감이어야 한다', () => {
    addFirepit((_, placement) => {
      if (placement.surface !== 'stone') expect(placement.finish).toBe('rawWood');
    }, createShapeData().add);
  });

  it('장작과 벤치의 양 끝은 단면과 긴 옆면 사이에 경사진 베벨이 있어야 한다', () => {
    const beveled: number[] = [];
    addFirepit((shape, placement) => {
      if (placement.surface !== 'wood') return;
      const { positions, indices } = shape;
      const half = Math.max(...positions.filter((_, i) => i % 3 === 1));
      if (half < 0.2) return; // 짧은 옆가지는 제외합니다.
      const ends = new Set<number>();
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = indices
          .slice(i, i + 3)
          .map(index => new Vec3().fromArray(positions, index * 3));
        if (Math.abs(a.y) < half - 0.03) continue;
        const normal = new Vec3().cross(b.sub(a), c.sub(a)).normalize();
        if (Math.abs(normal.y) > 0.3 && Math.abs(normal.y) < 0.98) ends.add(Math.sign(a.y));
      }
      beveled.push(ends.size);
    }, createShapeData().add);
    expect(beveled).toHaveLength(4 + CAMP_LOGS.length);
    expect(beveled.every(count => count === 2)).toBe(true);
  });

  it('화덕과 통나무는 뒷면을 그리지 않아도 모든 삼각형이 겉면을 향해야 한다', () => {
    const batch = createShapeData();
    addFirepit(batch.add, batch.add);
    const { positions, normals, indices } = batch.data;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = indices
        .slice(i, i + 3)
        .map(index => new Vec3().fromArray(positions, index * 3));
      const face = new Vec3().cross(b.sub(a), c.sub(a));
      const normal = new Vec3().fromArray(normals, indices[i] * 3);
      expect(face.dot(normal)).toBeGreaterThan(0);
    }
  });

  it('강돌은 화덕 안쪽이 더 어둡고 장작에는 숯보다 높은 위치까지 잔불이 남아야 한다', () => {
    const glow = createShapeData();
    const stones: number[] = [];
    addFirepit(({ positions, shades }, { at, surface }) => {
      if (surface !== 'stone' || !at || !shades) return;
      if (Math.hypot(at[0] - CAMPFIRE.x, at[2] - CAMPFIRE.z) < 0.5) return;
      const inside: number[] = [],
        outside: number[] = [];
      // 강돌은 로컬 +Z가 화덕 바깥을 향합니다.
      shades.forEach((shade, i) => {
        const z = positions[3 * i + 2];
        if (z < -0.5) inside.push(shade);
        if (z > 0.5) outside.push(shade);
      });
      /** 안팎의 같은 폭에서 밝기를 비교합니다. */
      const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
      stones.push(mean(inside) / mean(outside));
    }, glow.add);
    expect(stones.length).toBeGreaterThan(0);
    expect(stones.every(ratio => ratio < 0.85)).toBe(true);
    expect(Math.max(...heights(CAMPFIRE, CAMPFIRE.radius, glow))).toBeGreaterThan(0.15);
  });

  it('화덕 안에는 돌과 장작이 있고 숯불은 장작 윗면보다 낮게 빛나야 한다', () => {
    const stones = heights(CAMPFIRE, CAMPFIRE.radius, solid, 'stone');
    const wood = heights(CAMPFIRE, CAMPFIRE.radius, solid, 'wood');
    const coals = heights(CAMPFIRE, CAMPFIRE.radius, light);
    expect(Math.max(...stones)).toBeGreaterThan(0);
    expect(Math.max(...coals)).toBeGreaterThan(0);
    expect(Math.max(...wood)).toBeGreaterThan(Math.max(...coals));
    expect(coals).toHaveLength(light.data.positions.length / 3);
  });
});
