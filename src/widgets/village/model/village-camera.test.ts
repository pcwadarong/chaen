/* @vitest-environment node */

import {
  createFollowCamera,
  dragCamera,
  lookWithKeys,
  stepCamera,
  toGround,
  zoomCamera,
} from '@/widgets/village/model/village-camera';
import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_PLACES } from '@/widgets/village/model/village-map';
import { BODY_RADIUS, createWalker, WALK_SPEED } from '@/widgets/village/model/village-walk';

const FRAME = 1 / 60;

describe('toGround', () => {
  it('화면 위로 밀면, 카메라가 보는 쪽으로 가야 한다', () => {
    const north = toGround(0, { x: 0, y: 1 });
    expect(north.x).toBeCloseTo(0);
    expect(north.z).toBeCloseTo(-1);

    const turned = toGround(Math.PI / 2, { x: 0, y: 1 });
    expect(turned.x).toBeCloseTo(-1);
    expect(turned.z).toBeCloseTo(0);
  });

  it('화면 오른쪽으로 밀면, 카메라의 오른쪽으로 가야 한다', () => {
    expect(toGround(0, { x: 1, y: 0 }).x).toBeCloseTo(1);
    expect(toGround(Math.PI / 2, { x: 1, y: 0 }).z).toBeCloseTo(-1);
  });
});

describe('stepCamera', () => {
  it('처음에는, 걷는 사람의 뒤쪽 위에 있어야 한다', () => {
    const walker = createWalker();
    const position = stepCamera(createFollowCamera(walker), walker, FRAME, true);

    expect(position.z).toBeGreaterThan(walker.z + 4);
    expect(position.y).toBeGreaterThan(walker.y + 1);
  });

  it('등 뒤가 건물이면, 벽을 뚫지 않게 가까이 당겨야 한다', () => {
    const [{ size, x, z }] = VILLAGE_PLACES;
    const wall = z + size.halfZ;

    // 벽에서 떨어져 있을 때와, 등이 벽에 닿았을 때입니다.
    [2, BODY_RADIUS].forEach(gap => {
      const spot = { x, y: heightAt(x, wall + gap), z: wall + gap };
      const walker = { ...createWalker(), ...spot, heading: 0 };
      const position = stepCamera(createFollowCamera(walker), walker, FRAME, true);

      expect(position.z).toBeGreaterThan(wall);
    });
  });

  it('제자리에서 뛰면, 화면이 함께 튀지 않아야 한다', () => {
    const walker = createWalker();
    const camera = createFollowCamera(walker);
    const { y } = stepCamera(camera, walker, FRAME, true);
    const jumping = { ...walker, isGrounded: false, y: walker.y + 0.9 };

    expect(stepCamera(camera, jumping, FRAME, true).y).toBeCloseTo(y);
  });

  it('옆으로 걸으면 따라 돌지만, 움직임 줄이기 설정이면 돌지 않아야 한다', () => {
    const walker = {
      ...createWalker(),
      heading: Math.PI / 2,
      velocity: { x: WALK_SPEED, y: 0, z: 0 },
    };
    const following = { ...createFollowCamera(createWalker()) };
    const calm = { ...following };
    stepCamera(following, walker, 0.1, true);
    stepCamera(calm, walker, 0.1, false);

    expect(following.yaw).toBeLessThan(0);
    expect(calm.yaw).toBe(0);
  });

  it('손으로 돌린 직후에는, 저절로 되돌아가지 않아야 한다', () => {
    const walker = {
      ...createWalker(),
      heading: Math.PI / 2,
      velocity: { x: WALK_SPEED, y: 0, z: 0 },
    };
    const camera = createFollowCamera(createWalker());
    dragCamera(camera, 40, 0, 800);
    const { yaw } = camera;
    stepCamera(camera, walker, 0.1, true);

    expect(camera.yaw).toBe(yaw);
  });
});

describe('lookWithKeys', () => {
  it('오른쪽 키를 누르고 있으면, 보는 쪽이 오른쪽으로 돌고 저절로 되돌아가지 않아야 한다', () => {
    const camera = createFollowCamera(createWalker());
    lookWithKeys(camera, { turn: 1, zoom: 0 }, 0.2);

    expect(toGround(camera.yaw, { x: 0, y: 1 }).x).toBeGreaterThan(0.1);
    expect(camera.idle).toBe(0);
  });

  it('확대 키를 누르고 있으면, 다가가되 돌지는 않아야 한다', () => {
    const camera = createFollowCamera(createWalker());
    const { yaw, zoom } = camera;
    lookWithKeys(camera, { turn: 0, zoom: 1 }, 0.2);

    expect(camera.zoom).toBeLessThan(zoom);
    expect(camera.yaw).toBe(yaw);
  });
});

describe('dragCamera, zoomCamera', () => {
  it('아무리 끌거나 벌려도, 땅 밑으로 내려가거나 끝없이 멀어지지 않아야 한다', () => {
    const camera = createFollowCamera(createWalker());
    dragCamera(camera, 0, -9999, 800);
    zoomCamera(camera, 0.001);
    expect(camera.pitch).toBeGreaterThan(0);
    expect(camera.zoom).toBeLessThan(20);

    dragCamera(camera, 0, 9999, 800);
    zoomCamera(camera, 1000);
    expect(camera.pitch).toBeLessThan(Math.PI / 2);
    expect(camera.zoom).toBeGreaterThan(1);
  });
});
