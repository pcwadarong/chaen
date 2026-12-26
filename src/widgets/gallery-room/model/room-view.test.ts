/* @vitest-environment node */

import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import {
  createView,
  isSettled,
  moveView,
  type Point,
  projectPoint,
  resolvePose,
  resolveRay,
} from '@/widgets/gallery-room/model/room-view';

const LENS = { aspect: 1.6, fov: 38 };
const VIEW = { distance: 7, pitch: 0.4, target: { x: 0.5, y: 1.2, z: -0.8 }, yaw: 0.6 };

/** 같은 시점의 three.js 카메라입니다. 이 카메라가 보던 화면과 달라지면 안 됩니다. */
const createThreeCamera = () => {
  const camera = new PerspectiveCamera(LENS.fov, LENS.aspect, 0.1, 100);
  camera.position.set(...resolvePose(VIEW).position);
  camera.lookAt(VIEW.target.x, VIEW.target.y, VIEW.target.z);
  camera.updateMatrixWorld();

  return camera;
};

describe('room-view', () => {
  it('방의 점은 three.js 카메라가 보여주던 자리와 같은 자리에 보여야 한다', () => {
    const point: Point = [1.4, 0.3, -2];
    const { x, y } = new Vector3(...point).project(createThreeCamera());

    const screen = projectPoint(resolvePose(VIEW), LENS, point);

    expect(screen.x).toBeCloseTo((x + 1) / 2, 6);
    expect(screen.y).toBeCloseTo((1 - y) / 2, 6);
  });

  it('화면의 한 점에서 뻗은 방향은 그 자리에 보이는 점을 지나야 한다', () => {
    const point: Point = [1.4, 0.3, -2];
    const pose = resolvePose(VIEW);

    const ray = resolveRay(pose, LENS, projectPoint(pose, LENS, point));

    const toPoint = new Vector3(...point).sub(new Vector3(...pose.position)).normalize();
    expect(new Vector3(...ray).distanceTo(toPoint)).toBeLessThan(1e-6);
  });

  it('모션을 줄인 사용자에게는 중간 과정 없이 바로 도착해야 한다', () => {
    const now = createView([0, 0, 0], 0);
    const velocity = createView([0, 0, 0], 0);

    moveView(now, velocity, VIEW, 6, Number.POSITIVE_INFINITY);

    expect(now).toEqual(VIEW);
    expect(isSettled(now, velocity, VIEW)).toBe(true);
  });

  it('움직이기 시작하면 도착할 때까지 다 왔다고 하지 않다가, 결국 멈춰야 한다', () => {
    const now = createView([0, 0, 0], 0);
    const velocity = createView([0, 0, 0], 0);

    moveView(now, velocity, VIEW, 6, 1 / 60);
    expect(isSettled(now, velocity, VIEW)).toBe(false);

    for (let frame = 0; frame < 300; frame += 1) moveView(now, velocity, VIEW, 6, 1 / 60);
    expect(isSettled(now, velocity, VIEW)).toBe(true);
  });
});
