// @vitest-environment node
import { Ray, Vec3 } from 'playcanvas';
import { expect, it, vi } from 'vitest';

import { createRoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';

it('등을 개별로 껐다 켜면 해당 전구와 주변 빛만 바뀌고 같은 배열을 재사용해야 한다', () => {
  const render = vi.fn();
  const lamps = createRoomLamps(
    [
      { at: [0, 1, 2], half: [0.4, 0.25, 0.2] },
      { at: [2, 2, 1], half: [0.25, 0.25, 0.25] },
    ],
    render,
  );
  const ray = new Ray(new Vec3(2, 2, 4), new Vec3(0, 0, -1));
  const first = lamps.levels;
  expect(lamps.pick(ray)).toBe(1);
  const notify = vi.fn();
  const unsubscribe = lamps.subscribe(notify);
  lamps.toggle(1);
  expect(lamps.isOn(1)).toBe(false);
  expect(notify).toHaveBeenCalledTimes(1);
  expect([...first]).toEqual([1, 1]);
  lamps.update(0.2, false);
  expect([...first]).toEqual([1, 0.5]);
  lamps.update(0.2, false);
  expect([...first]).toEqual([1, 0]);
  lamps.toggle(1);
  expect(lamps.isOn(1)).toBe(true);
  lamps.update(0.2, false);
  expect([...first]).toEqual([1, 0.5]);
  lamps.update(0.2, false);
  lamps.update(0.1, false);
  expect([...first]).toEqual([1, 1]);
  expect(lamps.levels).toBe(first);
  expect(render).toHaveBeenCalledTimes(4);
  expect(notify).toHaveBeenCalledTimes(2);
  unsubscribe();
});

it('꺼지는 중 다시 누르면 그 밝기부터 되돌아가고, 동작 줄이기를 켜면 남은 변화가 한 번에 끝나야 한다', () => {
  const render = vi.fn();
  const lamps = createRoomLamps(
    [
      { at: [0, 1, 2], half: [0.4, 0.25, 0.2] },
      { at: [2, 2, 1], half: [0.25, 0.25, 0.25] },
    ],
    render,
  );
  lamps.toggle(0);
  lamps.update(0.3, false);
  const dim = lamps.levels[0];
  expect(dim).toBeGreaterThan(0);
  expect(dim).toBeLessThan(0.5);
  lamps.toggle(0);
  lamps.toggle(1);
  expect(lamps.levels[0]).toBe(dim);
  lamps.update(0.1, false);
  expect(lamps.levels[0]).toBeCloseTo(0.5);
  expect(lamps.levels[1]).toBeCloseTo(1 - dim);
  lamps.update(0, true);
  expect([...lamps.levels]).toEqual([1, 0]);
  lamps.toggle(1);
  lamps.toggle(1);
  lamps.update(0.1, false);
  expect(render).toHaveBeenCalledTimes(3);
});

it('등이 겹치면 가까운 것부터 고르고 빗나간 광선은 소품 선택을 막지 않아야 한다', () => {
  const lamps = createRoomLamps(
    [
      { at: [0, 1, 0], half: [0.4, 0.25, 0.2] },
      { at: [0, 1, 2], half: [0.25, 0.25, 0.25] },
    ],
    vi.fn(),
  );
  expect(lamps.pick(new Ray(new Vec3(0, 1, 5), new Vec3(0, 0, -1)))).toBe(1);
  expect(lamps.pick(new Ray(new Vec3(0, 2, 5), new Vec3(0, 0, -1)))).toBeUndefined();
});
