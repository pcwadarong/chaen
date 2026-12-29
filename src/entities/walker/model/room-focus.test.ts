// @vitest-environment node
import { expect, it } from 'vitest';

import { createRoomFocus } from '@/entities/walker/model/room-focus';

it('물건에 다가가는 중 초점을 풀면 지금 위치에서 돌아오고 정착한 뒤에는 갱신이 멎어야 한다', () => {
  const view = createRoomFocus({ pitch: 0.2, maxYaw: 0.4, vertical: [0.1, 0.8], zoom: [0.8, 3] });
  view.aim(1, 2, 5);
  expect(view.step(0.05, false, true)).toBe(true);
  const start = view.look.focus;
  expect(start).toBeGreaterThan(0);
  expect(start).toBeLessThan(1);
  view.step(0.05, false, false);
  expect(view.look.focus).toBeLessThan(start);
  view.step(0.05, true, false);
  expect(view.look).toEqual({ yaw: 0.4, pitch: 0.8, zoom: 3, focus: 0 });
  expect(view.step(0.05, false, false)).toBe(false);
});
