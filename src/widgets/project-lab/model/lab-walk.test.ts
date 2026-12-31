// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createWalker, stepWalker } from '@/entities/walker/model/walk';
import { LAB_ENTRY } from '@/widgets/project-lab/model/lab-camera';
import {
  DESK,
  LAB_DOORWAY,
  LAB_GROUND,
  LAB_PACE,
  nearbyStation,
  STOOL,
} from '@/widgets/project-lab/model/lab-walk';

describe('연구실 안에서 걷기', () => {
  it('들어온 자리에서 앞으로 걸으면, 문간을 지나 나가야 한다', () => {
    const w = createWalker({ x: 0, z: LAB_ENTRY.z, heading: Math.PI }, 0);
    expect(LAB_ENTRY.z + LAB_GROUND.radius).toBeLessThan(LAB_DOORWAY.from);
    for (let i = 0; i < 240; i++)
      stepWalker(
        w,
        { isRunning: false, jump: false, move: { x: 0, z: 1 } },
        1 / 60,
        LAB_GROUND,
        LAB_PACE,
      );

    expect(isSteppingOut(LAB_DOORWAY, w, true)).toBe(true);
  });

  it.each([
    [-3.12, 'scope'],
    [1.35, 'desk'],
    [2.92, 'notes'],
  ] as const)(
    '입구에서 x=%s를 따라 전진하면 %s 앞에 멈추고 물러나면 안내가 사라져야 한다',
    (x, id) => {
      const w = createWalker({ x, z: 2.8, heading: Math.PI }, 0);
      const walk = (z: number) => {
        for (let i = 0; i < (5 / LAB_PACE.walk.speed) * 60; i++)
          stepWalker(
            w,
            { isRunning: false, jump: false, move: { x: 0, z } },
            1 / 60,
            LAB_GROUND,
            LAB_PACE,
          );
      };
      walk(-1);
      expect(nearbyStation(w)).toBe(id);
      if (id === 'scope') expect(w.y).toBeCloseTo(0.9);
      else expect(w.z).toBeGreaterThan(-1.31);
      walk(1);
      expect(nearbyStation(w)).toBeNull();
      expect(w.y).toBe(0);
    },
  );
  it('관측대 옆에서 바로 걸어 들어가면 계단을 건너뛰지 않아야 한다', () => {
    const w = createWalker({ x: -4.75, z: -1.25, heading: 0 }, 0);
    for (let i = 0; i < 20; i++)
      stepWalker(
        w,
        { isRunning: false, jump: false, move: { x: 1, z: 0 } },
        1 / 60,
        LAB_GROUND,
        LAB_PACE,
      );
    expect(w.y).toBe(0);
    expect(w.x).toBeLessThan(-4);
  });
});

it('계단 가장자리에 정면으로 닿으면 캐릭터가 반 걸음 옆으로 튕기지 않아야 한다', () => {
  const point = LAB_GROUND.pushOut({ x: -2.26, z: 0.28 }, 0.24, 0);
  expect(point.x).toBeCloseTo(-2.26);
  expect(point.z).toBeGreaterThanOrEqual(0.3);
});

it('의자 앞에 다가가면 좌판 밖에서 멈추고, 앉을 자리는 상판 앞에 있어야 한다', () => {
  const x = DESK.x + STOOL.x * DESK.scale;
  const z = DESK.z + STOOL.z * DESK.scale;
  const stopped = LAB_GROUND.pushOut({ x, z }, LAB_GROUND.radius, 0);
  expect(stopped.z - z).toBeCloseTo(LAB_GROUND.radius + STOOL.radius * DESK.scale);
  expect(z - (DESK.z + 3.3 * DESK.scale)).toBeGreaterThanOrEqual(LAB_GROUND.radius);
  expect(nearbyStation(stopped)).toBe('desk');
});

it('축소한 책상 옆 통로에는 안내가 없고 오른쪽 노트 앞에서는 기록을 열 수 있어야 한다', () => {
  const front = DESK.z + 3.3 * DESK.scale + LAB_GROUND.radius;
  expect(nearbyStation({ x: -0.8, z: front })).toBeNull();
  expect(nearbyStation({ x: 3.5, z: front })).toBeNull();
  expect(nearbyStation({ x: 2.1, z: front })).toBe('notes');
});

it.each([false, true])(
  '관측대를 오르내릴 때 달리기 여부(%s)와 무관하게 발이 한 단씩 튀지 않아야 한다',
  isRunning => {
    const w = createWalker({ x: -3.12, z: 1.2, heading: Math.PI }, 0);
    for (const z of [-1, 1]) {
      let slope = 0;
      for (let i = 0; i < 200 && (z < 0 ? w.z > -1.7 : w.z < 1.2); i++) {
        const before = w.y;
        stepWalker(w, { isRunning, jump: false, move: { x: 0, z } }, 1 / 60, LAB_GROUND, LAB_PACE);
        expect(w.isGrounded).toBe(true);
        expect(Math.abs(w.y - before)).toBeLessThan(isRunning ? 0.065 : 0.02);
        slope = Math.max(slope, -z * w.incline);
      }
      expect(slope).toBeGreaterThan(0.45);
      expect(w.y).toBeCloseTo(z < 0 ? 0.9 : 0);
    }
  },
);
