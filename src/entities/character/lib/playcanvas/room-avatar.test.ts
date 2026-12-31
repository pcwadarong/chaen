// @vitest-environment node
import { AppBase, AppOptions, Entity, NullGraphicsDevice } from 'playcanvas';
import { Group } from 'three';
import { expect, it, onTestFinished, vi } from 'vitest';

import { createWardrobe } from '@/entities/character/lib/closet-rig';
import { createRoomAvatar } from '@/entities/character/lib/playcanvas/room-avatar';
import { createWalker } from '@/entities/walker/model/walk';

vi.mock('@/entities/character/lib/closet-rig', () => ({ createWardrobe: vi.fn() }));

/** 응답 시점만 제어하고 실제 방의 캐릭터와 발밑 그림자 표시 여부를 확인합니다. */
const setup = () => {
  vi.useFakeTimers();
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  app.init(options);
  const controller = new AbortController();
  onTestFinished(() => {
    controller.abort();
    app.destroy();
    vi.useRealTimers();
  });
  let finish!: () => void;
  let fail!: () => void;
  const pending = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  vi.mocked(createWardrobe).mockReturnValue({
    apply: () => pending,
    scene: new Group(),
    waveLength: 0,
    pose: vi.fn(),
    dispose: vi.fn(),
  });
  const invalidate = vi.fn();
  const avatar = createRoomAvatar({
    app,
    canvas,
    camera: new Entity('camera', app),
    invalidate,
    pace: {
      jog: { speed: 1.5, stride: 1.12 },
      walk: { speed: 1, stride: 0.9 },
      run: { speed: 2, stride: 1.4 },
    },
    walker: createWalker({ x: 1, z: 2, heading: 0 }, 0),
    signal: controller.signal,
  });
  return { app, avatar, invalidate, finish, fail, controller };
};

it('착장 응답이 늦어도 대체 모델을 만들지 않고 캐릭터가 보일 때만 발밑 그림자를 허용해야 한다', async () => {
  const { app, avatar, finish, invalidate } = setup();
  await vi.advanceTimersByTimeAsync(3000);
  avatar.pose(0.1, false);
  expect(app.root.children.filter(node => node.enabled)).toHaveLength(0);
  expect(avatar.visible).toBe(false);
  expect(invalidate).not.toHaveBeenCalled();
  finish();
  await vi.advanceTimersByTimeAsync(0);
  expect(invalidate).toHaveBeenCalledOnce();
  avatar.pose(0.1, false);
  expect(avatar.visible).toBe(true);
  avatar.pose(0.1, false, false);
  expect(avatar.visible).toBe(false);
});

it('첫 착장을 읽지 못한 방에서는 대체 모델과 발밑 그림자가 나타나지 않아야 한다', async () => {
  const { app, avatar, fail } = setup();
  fail();
  await vi.advanceTimersByTimeAsync(3000);
  avatar.pose(0.1, false);
  expect(app.root.children.filter(node => node.enabled)).toHaveLength(0);
  expect(avatar.visible).toBe(false);
});

it('착장이 준비되기 전에 방을 닫으면 장면 갱신을 요청하지 않아야 한다', async () => {
  const { controller, finish, invalidate } = setup();
  controller.abort();
  finish();
  await vi.advanceTimersByTimeAsync(3000);
  expect(invalidate).not.toHaveBeenCalled();
});
