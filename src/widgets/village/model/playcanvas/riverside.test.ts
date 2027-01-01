/* @vitest-environment node */
import { Quat, Vec3 } from 'playcanvas';
import { describe, expect, it } from 'vitest';

import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { addVillageNature } from '@/widgets/village/model/playcanvas/add-village-nature';
import { fieldstone } from '@/widgets/village/model/playcanvas/fieldstone';
import { addCattail } from '@/widgets/village/model/playcanvas/riverside';
import { MEADOW_ROCKS } from '@/widgets/village/model/village-meadow';
import { findRiver, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { CATTAILS, RIVER_ROCKS } from '@/widgets/village/model/village-rocks';

describe('시냇가의 이끼와 부들', () => {
  it('이끼가 낀 돌도 같은 메시를 쓰고 일부 정점에만 재질 마스크가 있어야 한다', () => {
    for (let seed = 0; seed < 12; seed++) {
      const bare = fieldstone(seed);
      const moss = fieldstone(seed, true);
      expect(moss.positions).toBe(bare.positions);
      expect(moss.indices).toBe(bare.indices);
      expect(bare.surfaceMask).toBeUndefined();
      const mask = moss.surfaceMask ?? [];
      expect(mask).toHaveLength(bare.positions.length / 3);
      expect(mask.every(v => v >= 0 && v <= 1)).toBe(true);
      expect(Math.max(...mask)).toBeGreaterThan(0.7);
      expect(mask.filter(v => v > 0.5).length).toBeLessThan(mask.length / 3);
    }
  });
  it('물가 돌에만 이끼가 붙고 길가와 물 한가운데의 돌은 원래 표면이 남아야 한다', () => {
    const patches = new Set<string>();
    const batch: ShapeBatch = {
      build: () => {
        throw new Error('배치만 검사합니다.');
      },
      add: (shape, { at }) => {
        if (at && shape.surfaceMask) patches.add([at[0], at[2]].join(','));
      },
    };
    addVillageNature(batch, batch, 'spring');
    for (const { x, z, isBank } of RIVER_ROCKS) expect(patches.has([x, z].join(','))).toBe(isBank);
    for (const { x, z } of MEADOW_ROCKS) expect(patches.has([x, z].join(','))).toBe(false);
  });

  it('강가 돌은 큰 돌 곁에 작은 돌이 모이고 부들 무리마다 줄기 수가 달라야 한다', () => {
    const banks = RIVER_ROCKS.filter(rock => rock.isBank);
    expect(banks.length).toBeGreaterThan(0);
    for (const rock of banks) {
      const nearby = banks.filter(other => Math.hypot(other.x - rock.x, other.z - rock.z) < 1.1);
      expect(nearby.some(other => Math.abs(other.size - rock.size) > 0.05)).toBe(true);
    }
    const counts = CATTAILS.map(
      plant =>
        CATTAILS.filter(other => Math.hypot(other.x - plant.x, other.z - plant.z) < 1.3).length,
    );
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...counts)).toBeGreaterThan(Math.min(...counts));
  });

  it('부들은 휘어진 잎 끝과 기울어진 이삭까지 강의 가장자리 밖에 있어야 한다', () => {
    let clearance = Infinity;
    for (const point of CATTAILS) {
      addCattail(({ positions }, { at, scale = 1, turn = [0, 0, 0] }) => {
        if (!at) return;
        const rotation = new Quat().setFromEulerAngles(...turn);
        const size = typeof scale === 'number' ? new Vec3(scale, scale, scale) : new Vec3(...scale);
        const vertex = new Vec3();
        for (let i = 0; i < positions.length; i += 3) {
          vertex.fromArray(positions, i).mul(size);
          rotation.transformVector(vertex, vertex);
          const { distance } = findRiver({ x: vertex.x + at[0], z: vertex.z + at[2] });
          clearance = Math.min(clearance, distance - VILLAGE_RIVER.halfWidth);
        }
      }, point);
    }
    expect(Number.isFinite(clearance)).toBe(true);
    expect(clearance).toBeGreaterThan(0.04);
  });
});
