/* @vitest-environment node */
import { describe, expect, it } from 'vitest';

import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { addVillageNature } from '@/widgets/village/model/playcanvas/add-village-nature';
import {
  addFallenLeaves,
  POLLEN,
  SHRUB,
  WILDFLOWER,
} from '@/widgets/village/model/playcanvas/roadside';
import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_PLAZA, VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { isMeadow, MEADOW_ROCKS } from '@/widgets/village/model/village-meadow';
import { findRiver, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { RIVER_ROCKS } from '@/widgets/village/model/village-rocks';

describe('산책길 가장자리', () => {
  it('바위와 그늘이 공유하는 자리는 길과 건물, 광장, 물가를 비워 두어야 한다', () => {
    expect(MEADOW_ROCKS.length).toBeGreaterThan(0);
    expect(MEADOW_ROCKS.every(rock => isMeadow(rock) && rock.size > 0)).toBe(true);
    expect(isMeadow(VILLAGE_PLAZA)).toBe(false);
    expect(isMeadow(VILLAGE_SPAWN)).toBe(false);
  });
  it('수면이 끝나는 강둑에서도 돌 밑면은 지형에 닿아야 한다', () => {
    const rocks = new Map(RIVER_ROCKS.map(rock => [rock.x, rock]));
    const batch: ShapeBatch = {
      build: () => {
        throw new Error('돌의 배치만 조사합니다.');
      },
      add: ({ positions }, { at, scale, surface }) => {
        if (!at || surface !== 'stone') return;
        const [x, y, z] = at;
        const rock = rocks.get(x);
        if (!rock || z !== rock.z) return;
        const height = typeof scale === 'number' ? scale : (scale?.[1] ?? 1);
        const levels = positions.filter((_, i) => i % 3 === 1).map(v => y + height * v);
        expect(Math.min(...levels)).toBeLessThan(heightAt(x, z));
        expect(Math.max(...levels)).toBeGreaterThan(rock.level);
        rocks.delete(x);
      },
    };
    addVillageNature(batch, batch, 'spring');
    expect(rocks.size).toBe(0);
  });

  it.each([
    ['관목', SHRUB],
    ['들꽃', WILDFLOWER],
    ['꽃술', POLLEN],
  ] as const)('%s의 정점에는 명암 차이가 있고 모든 면이 유효해야 한다', (_, shape) => {
    const { positions, normals, indices, shades } = shape;
    const count = positions.length / 3;
    expect(normals).toHaveLength(positions.length);
    expect(shades).toHaveLength(count);
    expect(Math.max(...shades)).toBeGreaterThan(Math.min(...shades));
    expect([...positions, ...normals, ...shades].every(Number.isFinite)).toBe(true);
    expect(indices.length % 3).toBe(0);
    expect(indices.every(i => Number.isInteger(i) && i >= 0 && i < count)).toBe(true);
  });
});

it.each(['spring', 'autumn'] as const)(
  '%s에는 길가에 떨어진 잎이 지면에 붙고 물과 광장을 비워야 한다',
  season => {
    const spots: number[][] = [];
    addFallenLeaves((shape, { at }) => {
      if (!at) throw new Error('잎의 위치가 필요합니다.');
      const [x, y, z] = at;
      expect(y - heightAt(x, z)).toBeCloseTo(0.01, 2);
      expect(Math.hypot(x - VILLAGE_PLAZA.x, z - VILLAGE_PLAZA.z)).toBeGreaterThan(
        VILLAGE_PLAZA.radius,
      );
      expect(findRiver({ x, z }).distance).toBeGreaterThan(VILLAGE_RIVER.halfWidth);
      expect(shape.indices.length / 3).toBeLessThanOrEqual(5);
      spots.push([x, z]);
    }, season);
    expect(spots.some(([x, z]) => Math.hypot(x - VILLAGE_SPAWN.x, z - VILLAGE_SPAWN.z) < 2)).toBe(
      true,
    );
  },
);
