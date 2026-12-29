/* @vitest-environment node */
import { expect, it } from 'vitest';

import { isSteppingOut } from '@/entities/walker/model/exit-mat';
import { createWalker, stepWalker } from '@/entities/walker/model/walk';
import {
  nearbyStation,
  OFFICE_ENTRY,
  OFFICE_EXIT,
  OFFICE_GROUND,
  OFFICE_PACE,
  officeView,
  printerFrame,
} from '@/widgets/office/model/office';

it('사무실에 들어오면 천 밖에 서고, 마을 쪽으로 걸어 천 가운데에 닿을 때 나가야 한다', () => {
  const walker = createWalker(OFFICE_ENTRY, 0);
  expect(walker.z + OFFICE_GROUND.radius).toBeLessThan(OFFICE_EXIT.z - OFFICE_EXIT.halfZ);
  expect(isSteppingOut(OFFICE_EXIT, walker, false)).toBe(false);
  for (let frame = 0; frame < 60; frame++) {
    stepWalker(
      walker,
      { isRunning: false, jump: false, move: { x: 0, z: 1 } },
      1 / 60,
      OFFICE_GROUND,
      OFFICE_PACE,
    );
    if (isSteppingOut(OFFICE_EXIT, walker, true)) break;
  }
  expect(isSteppingOut(OFFICE_EXIT, walker, true)).toBe(true);
  expect(walker.z).toBeGreaterThanOrEqual(OFFICE_EXIT.z);
  expect(walker.z).toBeLessThan(OFFICE_EXIT.z + OFFICE_EXIT.halfZ);
  expect(isSteppingOut(OFFICE_EXIT, walker, false)).toBe(false);
});

it.each([390 / 844, 16 / 9])('기본 구도에서 화면 비율이 %f이면 나가는 천이 보여야 한다', aspect => {
  const view = officeView(OFFICE_ENTRY, aspect, { yaw: 0, pitch: 0.211, zoom: 1 }, 0, 'game');
  const nearEdge = OFFICE_EXIT.z + OFFICE_EXIT.halfZ;
  const elevation = Math.atan2(view.y, view.z - nearEdge);
  expect(elevation - view.pitch).toBeLessThan((view.fov * Math.PI) / 360);
});

it('책상과 게임기 탁자를 향해 걸으면 앞에서 멈추고 각 물건의 단축키가 나타나야 한다', () => {
  for (const [x, z, id] of [
    [0, 0.62, 'resume'],
    [-2.55, 0.8, 'game'],
    [2.42, -1, 'printer'],
  ] as const) {
    const at = OFFICE_GROUND.pushOut({ x, z }, OFFICE_GROUND.radius, 0);
    expect(at.z).toBeGreaterThan(z);
    expect(nearbyStation(at)).toBe(id);
  }
  expect(nearbyStation({ x: 0, z: 2.25 })).toBeNull();
});
it('코드 오류는 두 번만 점멸하고 출력 완료 후에는 용지가 그대로 남아야 한다', () => {
  expect([0, 180, 360, 540, 720].map(t => printerFrame('error', t, false).led)).toEqual([
    'red',
    'off',
    'red',
    'off',
    'off',
  ]);
  expect(printerFrame('ready', 5000, false)).toMatchObject({
    progress: 1,
    led: 'green',
  });
  expect(printerFrame('printing', 0, true).progress).toBe(1);
});

it('양쪽 벽에 붙어 회전하거나 멀어져도 카메라가 벽을 넘어가면 안 된다', () => {
  for (const x of [-3.24, 3.43])
    for (const aspect of [0.46, 1.55, 2.4])
      for (const zoom of [0.87, 1, 2.88]) {
        const view = officeView(
          { x, z: 1 },
          aspect,
          { yaw: Math.sign(x) * 0.42, pitch: 0.21, zoom },
          0,
          'game',
        );
        expect(Math.abs(view.x)).toBeLessThan(4.7);
      }
});

it('책상에 바짝 붙어 확대해도 바인더 뒤쪽 가장자리가 화면 상단 안에 남아야 한다', () => {
  const view = officeView({ x: 0, z: 0.89 }, 1.55, { yaw: 0, pitch: 0.211, zoom: 2.88 }, 0, 'game');
  const elevation = Math.atan2(view.y - 1.26, view.z + 0.46);
  expect(view.pitch - elevation).toBeLessThan((view.fov * Math.PI) / 360);
});
