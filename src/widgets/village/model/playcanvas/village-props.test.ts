/* @vitest-environment node */
import { describe, expect, it } from 'vitest';

import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import { addVillageProps } from '@/widgets/village/model/playcanvas/village-props';
import { heightAt } from '@/widgets/village/model/village-ground';
import { CAMP_LOGS, CAMPFIRE, PHOTO_BOOTH } from '@/widgets/village/model/village-map';

const solid = createShapeData();
const light = createShapeData();
addVillageProps(solid.add, light.add);

/** 지정한 소품의 중심 근처에서 바닥을 기준으로 잰 꼭짓점 높이입니다. */
const heights = ({ x, z }: { x: number; z: number }, radius: number, batch = solid) => {
  const { positions } = batch.data;
  const y = heightAt(x, z);
  const values: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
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

  it('돌로 둘러싼 화덕에서는 불꽃이 돌보다 높고 불빛은 화덕 안에 머물러야 한다', () => {
    const fire = heights(CAMPFIRE, CAMPFIRE.radius, light);
    expect(Math.max(...fire)).toBeGreaterThan(Math.max(...heights(CAMPFIRE, CAMPFIRE.radius)));
    expect(heights(CAMPFIRE, CAMPFIRE.radius * 2, light)).toEqual(fire);
  });
});
