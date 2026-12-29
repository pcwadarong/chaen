// @vitest-environment node
import { GraphNode } from 'playcanvas';
import { expect, it } from 'vitest';

import {
  createSlide,
  createSpin,
  createSway,
  createSwing,
  createTwinkle,
} from '@/entities/walker/model/playcanvas/room-motion';

it('회전 중에 다시 건드려도 지구본의 축은 고정되고 감속이 끝나면 갱신을 멈춰야 한다', () => {
  const globe = new GraphNode();
  globe.setLocalEulerAngles(0, -45, 23);
  const pole = globe.up.clone();
  const spin = createSpin(globe);
  expect(spin.update(0.1, false)).toBe(false);
  spin.touch();
  spin.update(0.2, false);
  const first = globe.forward.clone();
  spin.touch();
  expect(globe.forward.equalsApprox(first)).toBe(true);
  spin.update(0.2, false);
  expect(globe.forward.dot(first)).toBeLessThan(0.95);
  spin.update(4, false);
  expect(globe.up.dot(pole)).toBeCloseTo(1);
  expect(spin.update(0.1, false)).toBe(false);
});

it('같은 시간 동안 지구본을 돌리면 프레임 간격이 달라도 같은 경도에서 멈춰야 한다', () => {
  const finish = (fps: number) => {
    const globe = new GraphNode();
    const spin = createSpin(globe);
    spin.touch();
    for (let i = 0; i < fps * 4; i++) spin.update(1 / fps, false);
    return globe.forward.clone();
  };
  expect(finish(30).dot(finish(120))).toBeCloseTo(1);
});

it('화초를 누르면 먼저 휜 잎이 돌아올 때 뒤늦게 따라온 잎은 아직 왼쪽에 있어야 한다', () => {
  const bend = new Float32Array(4);
  const sway = createSway(bend, 1, 0.06);
  sway.touch();
  sway.update(0.05, false);
  expect(Math.abs(bend[2])).toBe(0);
  expect(bend[3]).toBeLessThan(0);
  sway.update(0.07, false);
  expect(bend[2]).toBeLessThan(0);
  expect(bend[3]).toBeLessThan(bend[2]);
  expect([...bend.slice(0, 2)]).toEqual([0, 0]);
  sway.update(0.19, false);
  expect(bend[2]).toBeLessThan(0);
  expect(bend[3]).toBeGreaterThan(0);
  sway.update(0.17, false);
  expect(bend[2]).toBeGreaterThan(0);
  expect(bend[2]).toBeLessThan(0.025);
  sway.update(1.02, false);
  expect([...bend]).toEqual([0, 0, 0, 0]);
  expect(sway.update(0.1, false)).toBe(false);
});

it('다시 건드려도 잎은 원래 폭 안에서 움직이고 동작 줄이기에서는 바로 멈춰야 한다', () => {
  const bend = new Float32Array(2);
  const sway = createSway(bend, 0, 0.06);
  for (let i = 0; i < 15; i++) {
    sway.touch();
    sway.update(0.04, false);
    for (const value of bend) expect(Math.abs(value)).toBeLessThanOrEqual(0.061);
  }
  sway.update(0.1, true);
  expect([...bend]).toEqual([0, 0]);
});

it('책과 서랍이 움직일 때 다시 눌러도 이동 한계를 넘지 않고 원래 위치로 정확히 돌아와야 한다', () => {
  const drawer = new GraphNode();
  drawer.setLocalPosition(1, 2, -0.892);
  const slide = createSlide(drawer, [0, 0, -0.161]);
  slide.touch();
  slide.update(0.24, false);
  expect(drawer.getLocalPosition().z).toBeCloseTo(-1.053);
  slide.touch();
  slide.update(0.25, false);
  expect(drawer.getLocalPosition().z).toBeGreaterThanOrEqual(-1.05301);
  slide.update(1, false);
  expect(drawer.getLocalPosition().z).toBeCloseTo(-0.892);
  expect(slide.update(0.1, false)).toBe(false);
});

it('샹들리에를 흔들면 고정점은 그대로 두고 양방향으로 감쇠한 뒤 동작 줄이기에서 즉시 멈춰야 한다', () => {
  const pivot = new GraphNode();
  pivot.setLocalPosition(0, 6.61, 0.6);
  const swing = createSwing(pivot);
  swing.touch();
  swing.update(0.2, false);
  const first = pivot.up.x;
  expect(Math.abs(first)).toBeGreaterThan(0.04);
  swing.update(0.41, false);
  expect(pivot.up.x * first).toBeLessThan(0);
  expect(Math.abs(pivot.up.x)).toBeLessThan(Math.abs(first));
  swing.update(0.02, true);
  expect(pivot.up.x).toBeCloseTo(0);
  expect(pivot.getLocalPosition().y).toBe(6.61);
  expect(swing.update(0.02, true)).toBe(false);
});

it('별은 차례로 커졌다 사라지고, 연타해도 처음부터 다시 시작하지 않으며 끝나면 밝기도 돌아와야 한다', () => {
  const stars = [new GraphNode(), new GraphNode()];
  const size = (i: number) => stars[i].getLocalScale().x;
  let light = 0;
  const twinkle = createTwinkle(stars, amount => {
    light = amount;
  });
  expect(size(0)).toBe(0);
  expect(twinkle.update(0.1, false)).toBe(false);
  twinkle.touch();
  twinkle.update(0.1, false);
  expect(size(0)).toBeGreaterThan(0.5);
  expect(size(1)).toBe(0);
  expect(light).toBeGreaterThan(0);
  const before = size(0);
  twinkle.touch();
  twinkle.update(0.05, false);
  expect(size(0)).toBeGreaterThan(before);
  twinkle.update(2, false);
  expect([size(0), size(1), light]).toEqual([0, 0, 0]);
  expect(twinkle.update(0.1, false)).toBe(false);
});
