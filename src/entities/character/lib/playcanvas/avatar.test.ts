// @vitest-environment node
import { AppBase, AppOptions, NullGraphicsDevice } from 'playcanvas';
import { Group } from 'three';
import { expect, it, vi } from 'vitest';

import {
  AVATAR_SCALE,
  BENCH_DOWN_SECONDS,
  BENCH_UP_SECONDS,
} from '@/entities/character/lib/avatar-motion';
import { createWardrobe } from '@/entities/character/lib/closet-rig';
import { createAvatar } from '@/entities/character/lib/playcanvas/avatar';
import { defaultLook } from '@/entities/character/model/closet';
import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { createWalker } from '@/entities/walker/model/walk';

vi.mock('@/entities/character/lib/closet-rig', () => ({ createWardrobe: vi.fn() }));

const pace = {
  jog: { speed: 1.5, stride: 1.12 },
  walk: { speed: 1, stride: 0.9 },
  run: { speed: 2, stride: 1.4 },
};
const walker = createWalker({ x: 1, z: 2, heading: 0 }, 0);

/** GLB 응답 순서만 제어하고 장면 배율과 표시 여부는 실제 엔티티로 확인합니다. */
const setup = (scale = 0.8) => {
  const canvas = {} as HTMLCanvasElement;
  const app = new AppBase(canvas);
  const options = new AppOptions();
  options.graphicsDevice = new NullGraphicsDevice(canvas);
  app.init(options);
  const wardrobe = {
    apply: vi.fn<ReturnType<typeof createWardrobe>['apply']>().mockResolvedValue(undefined),
    scene: new Group(),
    waveLength: 0,
    pose: vi.fn(),
    dispose: vi.fn(),
  };
  vi.mocked(createWardrobe).mockReturnValue(wardrobe);
  const avatar = createAvatar(app, pace, { scale });
  return { app, avatar, wardrobe };
};

it('걸음이 남은 채 앉더라도 벤치가 자세를 정하고 기립을 마치면 발이 다시 지면에 닿아야 한다', async () => {
  const { app, avatar, wardrobe } = setup(AVATAR_SCALE);
  const person = createWalker({ x: 2, z: 4, heading: 0.6 }, 0.2);
  const dt = 1 / 60;
  try {
    await avatar.restore();
    person.velocity.z = 1;
    avatar.walk(person, dt, false);
    avatar.walk(person, dt, false, { clip: 'bench_down', time: 0 });
    expect(wardrobe.pose).toHaveBeenLastCalledWith('bench_down', 0, dt);
    expect(avatar.root.getPosition().y).toBeCloseTo(person.y);
    avatar.walk(person, dt, false, { clip: 'bench_down', time: BENCH_DOWN_SECONDS });
    const seated = avatar.root.getPosition().clone();
    expect(seated.y + 0.347 * AVATAR_SCALE).toBeCloseTo(person.y + SEAT_HEIGHT, 3);
    avatar.walk(person, dt, false, { clip: 'bench_sit', time: 0 });
    expect(wardrobe.pose).toHaveBeenLastCalledWith('bench_sit', 0, dt);
    expect(avatar.root.getPosition().equals(seated)).toBe(true);
    avatar.walk(person, dt, false, { clip: 'bench_up', time: 0 });
    expect(wardrobe.pose).toHaveBeenLastCalledWith('bench_up', 0, dt);
    expect(avatar.root.getPosition().equals(seated)).toBe(true);
    avatar.walk(person, dt, false, { clip: 'bench_up', time: BENCH_UP_SECONDS });
    expect(avatar.root.getPosition().y).toBeCloseTo(person.y);
    person.velocity.z = 0;
    avatar.walk(person, dt, false);
    expect(wardrobe.pose).toHaveBeenLastCalledWith('idle', dt, dt);
  } finally {
    avatar.dispose();
    app.destroy();
  }
});

it('저장한 옷이 준비되면 장면과 보폭에 같은 배율을 적용하고 대기 동작을 이어가야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  try {
    const loading = avatar.restore();
    expect(avatar.walk(walker, 0.1, false)).toBe(false);
    await loading;
    expect(createWardrobe).toHaveBeenLastCalledWith({ pace, scale: 0.8 });
    expect(avatar.root.getLocalScale().x).toBeCloseTo(0.8);
    expect(avatar.walk(walker, 0.1, false)).toBe(true);
    avatar.walk(walker, 0.1, false);
    expect(wardrobe.pose).toHaveBeenLastCalledWith('idle', 0.2, 0.1);
    expect(wardrobe.apply).toHaveBeenCalledTimes(1);
  } finally {
    avatar.dispose();
    app.destroy();
  }
});

it('편집을 닫으면 저장한 옷만 다시 입히고 늦게 도착한 미리보기를 승인하지 않아야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  vi.stubGlobal('window', { localStorage: { getItem: () => JSON.stringify(defaultLook) } });
  try {
    let finish!: () => void;
    const loading = new Promise<void>(resolve => {
      finish = resolve;
    });
    wardrobe.apply.mockReturnValueOnce(loading);
    const request = {
      look: { ...defaultLook, top: 'A1' as const },
      ready: vi.fn(),
      failed: vi.fn(),
    };
    avatar.preview({ request, waveAt: 0, yaw: 0 }, walker, app.root, false);
    await avatar.restore();
    expect(avatar.walk(walker, 0.1, false)).toBe(true);
    expect(wardrobe.apply).toHaveBeenCalledTimes(2);
    expect(wardrobe.apply).toHaveBeenLastCalledWith(defaultLook);
    finish();
    await loading;
    expect(request.ready).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    avatar.dispose();
    app.destroy();
  }
});

it('미리보기를 닫고 이동하면 마지막 저장 조합을 한 번만 다시 읽어야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  const saved = { ...defaultLook, hair: 'H05', top: 'D2' };
  vi.stubGlobal('window', { localStorage: { getItem: () => JSON.stringify(saved) } });
  try {
    await avatar.restore();
    const request = { look: defaultLook, ready: vi.fn(), failed: vi.fn() };
    const live = { request, waveAt: 0, yaw: 0 };
    avatar.preview(live, walker, app.root, false);
    await Promise.resolve();
    avatar.preview(live, walker, app.root, false);
    expect(request.ready).toHaveBeenCalledTimes(1);
    expect(wardrobe.apply).toHaveBeenLastCalledWith(defaultLook);
    avatar.walk(walker, 0.1, false);
    avatar.walk(walker, 0.1, false);
    expect(wardrobe.apply).toHaveBeenCalledTimes(3);
    expect(wardrobe.apply).toHaveBeenLastCalledWith(saved);
  } finally {
    vi.unstubAllGlobals();
    avatar.dispose();
    app.destroy();
  }
});

it('복원에 실패하면 캐릭터를 숨기고 장면을 닫은 후에는 다시 표시하지 않아야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  try {
    await avatar.restore();
    expect(avatar.walk(walker, 0.1, false)).toBe(true);
    wardrobe.apply.mockRejectedValueOnce(new Error());
    await avatar.restore();
    expect(avatar.root.enabled).toBe(false);
    expect(avatar.walk(walker, 0.1, false)).toBe(false);
    const retry = avatar.restore();
    avatar.dispose();
    await retry;
    expect(avatar.walk(walker, 0.1, false)).toBe(false);
    expect(wardrobe.dispose).toHaveBeenCalledTimes(1);
  } finally {
    avatar.dispose();
    app.destroy();
  }
});

it('장면이 먼저 닫히면 그래픽 장치가 사라지기 전에 착장 캐시를 한 번만 해제해야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  await avatar.restore();
  app.destroy();
  expect(wardrobe.dispose).toHaveBeenCalledTimes(1);
  avatar.dispose();
  expect(wardrobe.dispose).toHaveBeenCalledTimes(1);
});

it('첫 로딩이 한 번 실패하면 같은 착장만 재시도하고 준비되기 전까지 캐릭터를 숨겨야 한다', async () => {
  const { app, avatar, wardrobe } = setup();
  vi.useFakeTimers();
  try {
    wardrobe.apply.mockRejectedValueOnce(new Error());
    const loading = avatar.restore();
    await vi.advanceTimersByTimeAsync(0);
    expect(avatar.walk(walker, 0.1, false)).toBe(false);
    expect(avatar.root.enabled).toBe(false);
    await vi.runAllTimersAsync();
    await loading;
    expect(wardrobe.apply).toHaveBeenCalledTimes(2);
    expect(wardrobe.apply.mock.calls[0]).toEqual(wardrobe.apply.mock.calls[1]);
    expect(avatar.walk(walker, 0.1, false)).toBe(true);
  } finally {
    vi.useRealTimers();
    avatar.dispose();
    app.destroy();
  }
});
