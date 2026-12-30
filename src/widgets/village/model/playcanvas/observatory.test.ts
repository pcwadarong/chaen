/* @vitest-environment node */

import { Camera, GraphNode, NullGraphicsDevice } from 'playcanvas';
import { assert, describe, expect, it, vi } from 'vitest';

import { createObservatory } from '@/widgets/village/model/playcanvas/observatory';
import { createVillageView } from '@/widgets/village/model/playcanvas/village-view';

/** 마을 전체가 보이는 거리에서 카메라를 돌려 시야 안팎을 구분합니다. */
const createCamera = () => {
  const device = new NullGraphicsDevice({ width: 640, height: 480 } as HTMLCanvasElement);
  const camera = new Camera(device);
  camera.node = new GraphNode();
  camera.node.setPosition(0, 0, 60);
  return { camera, device };
};

/** 돔 아래의 받침대가 망원경의 기본 방향을 정하고, 망원경은 그 안에서 위아래로 움직입니다. */
const setup = () => {
  const root = new GraphNode();
  const dome = new GraphNode('lab-dome');
  const mount = new GraphNode();
  const telescope = new GraphNode('lab-telescope');
  root.addChild(dome);
  dome.addChild(mount);
  mount.setLocalEulerAngles(0, 45, 0);
  mount.addChild(telescope);

  const observatory = createObservatory(root);
  assert.exists(observatory);
  return { dome, telescope, observatory, update: observatory.update };
};

describe('연구실 천문대', () => {
  it('장면이 움직이면 돔은 좌우 12도, 망원경은 상하 6도 안에서 함께 움직여야 한다', () => {
    const { dome, telescope, update } = setup();
    let maxYaw = 0;
    let maxPitch = 0;
    for (let frame = 1; frame <= 60 * 60; frame += 1) {
      update(1 / 60, false);
      const yaw = Math.abs(dome.getLocalEulerAngles().y);
      const pitch = Math.abs(telescope.getLocalEulerAngles().x);
      if (frame === 60) {
        expect(yaw).toBeGreaterThan(0);
        expect(pitch).toBeGreaterThan(0);
      }
      maxYaw = Math.max(maxYaw, yaw);
      maxPitch = Math.max(maxPitch, pitch);
    }
    expect(maxYaw).toBeLessThanOrEqual(12.0001);
    expect(maxPitch).toBeLessThanOrEqual(6.0001);
  });

  it('움직임 줄이기를 켜면 돔과 망원경은 원래 자세로 돌아가 그대로 있어야 한다', () => {
    const { dome, telescope, update } = setup();
    for (let frame = 0; frame < 60; frame += 1) update(1 / 60, false);
    for (let frame = 0; frame < 60; frame += 1) {
      update(1 / 60, true);
      expect(dome.getLocalEulerAngles().length()).toBeCloseTo(0);
      expect(telescope.getLocalEulerAngles().length()).toBeCloseTo(0);
    }
  });

  it('화면 밖에서는 돔과 망원경이 멈추고 다시 보이면 멈춘 자세에서 한 프레임만 움직여야 한다', () => {
    const { camera, device } = createCamera();
    try {
      const { dome, telescope, observatory, update } = setup();
      const updateView = createVillageView(observatory);
      const reference = setup();
      updateView(camera);
      update(1 / 60, false);
      reference.update(1 / 60, false);
      expect(dome.getLocalEulerAngles().y).not.toBe(0);
      expect(telescope.getLocalEulerAngles().x).not.toBe(0);

      camera.node.setEulerAngles(0, 180, 0);
      updateView(camera);
      for (let i = 0; i < 120; i++) update(1 / 60, false);
      expect(dome.getLocalRotation()).toEqual(reference.dome.getLocalRotation());
      expect(telescope.getLocalRotation()).toEqual(reference.telescope.getLocalRotation());

      camera.node.setEulerAngles(0, 0, 0);
      updateView(camera);
      update(1 / 60, false);
      reference.update(1 / 60, false);
      expect(dome.getLocalRotation()).toEqual(reference.dome.getLocalRotation());
      expect(telescope.getLocalRotation()).toEqual(reference.telescope.getLocalRotation());

      // 화면 밖에서도 그림자가 남으므로 동작 줄이기는 바로 반영합니다.
      camera.node.setEulerAngles(0, 180, 0);
      updateView(camera);
      update(1 / 60, true);
      expect(dome.getLocalEulerAngles().length()).toBeCloseTo(0);
      expect(telescope.getLocalEulerAngles().length()).toBeCloseTo(0);
    } finally {
      device.destroy();
    }
  });

  it('연구실 모델이 없어도 나머지 대상은 한 번 갱신한 카메라 시야를 함께 써야 한다', () => {
    const missing = createObservatory(new GraphNode());
    expect(missing).toBeNull();
    const { camera, device } = createCamera();
    try {
      const first = setup();
      const second = setup();
      const refresh = vi.spyOn(camera, 'updateFrustum');
      const updateView = createVillageView(first.observatory, missing, second.observatory);
      camera.node.setEulerAngles(0, 180, 0);
      updateView(camera);
      expect(refresh).toHaveBeenCalledOnce();
      for (const { dome, update } of [first, second]) {
        update(1 / 60, false);
        expect(dome.getLocalEulerAngles().length()).toBeCloseTo(0);
      }
    } finally {
      device.destroy();
    }
  });
});
