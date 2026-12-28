/* @vitest-environment node */

import { GraphNode } from 'playcanvas';
import { describe, expect, it } from 'vitest';

import { createObservatory } from '@/widgets/village/model/playcanvas/observatory';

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

  return { dome, telescope, update: createObservatory(root) };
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

  it('연구실 모델이 없어도 장면 갱신은 오류 없이 끝나야 한다', () => {
    const update = createObservatory(new GraphNode());
    expect(() => update(1 / 60, false)).not.toThrow();
    expect(() => update(1 / 60, true)).not.toThrow();
  });
});
