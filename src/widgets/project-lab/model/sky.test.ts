/* @vitest-environment node */

import { expect, it } from 'vitest';

import { aimSky, dragSky, locateSky, SKY_HOME, zoomSky } from '@/widgets/project-lab/model/sky';

it('관측 범위를 넘어 끌거나 확대해도 돔과 경통은 움직일 수 있는 각도에 머물러야 한다', () => {
  expect(aimSky(-50, 40, 6)).toEqual({ yaw: -12, pitch: 5, zoom: 2.6 });
  expect(aimSky(26, -11, 0)).toEqual({ yaw: 12, pitch: -5, zoom: 0.7 });
});

it('같은 거리를 끌면 확대 배율과 관계없이 별이 손가락을 따라 움직여야 한다', () => {
  for (const zoom of [0.7, 1, 2.6]) {
    const next = dragSky({ ...SKY_HOME, zoom }, 42, -20, 688);
    expect(next.yaw).toBeLessThan(0);
    expect(next.pitch).toBeLessThan(0);
    const { x, y } = locateSky(next);
    expect(x).toBeCloseTo(21);
    expect(y).toBeCloseTo(-10);
  }
});

it('돔을 끝까지 돌렸다가 반대로 끌면 지체 없이 반대 방향으로 돌아와야 한다', () => {
  const edge = dragSky(SKY_HOME, 2400, -2400, 344);
  const back = dragSky(edge, -2, 3, 344);
  expect(back.yaw).toBeGreaterThan(edge.yaw);
  expect(back.pitch).toBeGreaterThan(edge.pitch);
});

it('관측 범위 끝에서 같은 방향으로 계속 끌거나 확대하면 기존 화면을 유지해야 한다', () => {
  const edge = aimSky(12, 5, 2.6);
  expect(dragSky(edge, -30, 10, 344)).toBe(edge);
  expect(zoomSky(edge, 1.4)).toBe(edge);
  expect(zoomSky(edge, 0.5)).toEqual({ ...edge, zoom: 1.3 });
});
