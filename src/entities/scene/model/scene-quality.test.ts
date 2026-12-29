import type { AppBase } from 'playcanvas';

import { type SceneQuality, watchFrames } from '@/entities/scene/model/scene-quality';

/** 저장된 값을 처음부터 다시 읽게 새로 불러옵니다. */
const loadQuality = () => import('@/entities/scene/model/scene-quality');

/** 같은 빠르기로 정한 시간만큼 그립니다. */
const draw = (watch: ReturnType<typeof watchFrames>, fps: number, seconds: number) => {
  for (let frame = 0; frame < fps * seconds; frame += 1) watch.tick(1 / fps);
};

describe('watchFrames', () => {
  it('시작한 직후 잠깐 느린 것이면, 화질을 내리지 않아야 한다', () => {
    const change = vi.fn();
    const watch = watchFrames('high', change);
    draw(watch, 10, 5);
    draw(watch, 60, 30);

    expect(change).not.toHaveBeenCalled();
  });

  it('계속 느리면, 한 단계씩 가장 낮은 단계까지만 내려야 한다', () => {
    const change = vi.fn<(quality: SceneQuality) => void>();
    draw(watchFrames('high', change), 15, 120);

    expect(change.mock.calls.flat()).toEqual(['medium', 'low']);
  });

  it('저전력 모드처럼 30fps로 고르게 그리면, 화질을 내리지 않아야 한다', () => {
    const change = vi.fn();
    draw(watchFrames('high', change), 30, 120);

    expect(change).not.toHaveBeenCalled();
  });

  it('부드러워지면 다시 올리고, 올린 단계에서 또 느려지면 더는 올리지 않아야 한다', () => {
    const change = vi.fn<(quality: SceneQuality) => void>();
    const watch = watchFrames('medium', change);
    draw(watch, 60, 24);
    expect(change).toHaveBeenLastCalledWith('high');

    draw(watch, 15, 16);
    expect(change).toHaveBeenLastCalledWith('medium');
    draw(watch, 60, 120);
    expect(change).toHaveBeenCalledTimes(2);
  });
});

describe('followSceneQuality', () => {
  let quality: Awaited<ReturnType<typeof loadQuality>>;

  beforeEach(async () => {
    vi.resetModules();
    window.localStorage.clear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        disconnect = vi.fn();
        observe = vi.fn();
      },
    );
    vi.stubGlobal('devicePixelRatio', 3);
    quality = await loadQuality();
  });
  afterEach(() => vi.unstubAllGlobals());

  /** 화질을 따르는 가짜 앱을 만듭니다. */
  const follow = () => {
    const app = { graphicsDevice: { maxPixelRatio: 0 }, on: vi.fn(), renderNextFrame: false };
    const controller = new AbortController();
    quality.followSceneQuality(
      app as unknown as AppBase,
      document.createElement('canvas'),
      controller.signal,
    );

    return { app, controller };
  };

  it('화질을 고르면, 멈춰 있던 장면도 그 배율로 다시 그려야 한다', () => {
    const { app } = follow();
    expect(app.graphicsDevice.maxPixelRatio).toBe(1.75);

    app.renderNextFrame = false;
    quality.pickSceneQuality('low');
    expect(app.graphicsDevice.maxPixelRatio).toBe(1);
    expect(app.renderNextFrame).toBe(true);
  });

  it('고른 화질은, 다음에 들어와도 그대로여야 한다', async () => {
    quality.pickSceneQuality('medium');
    vi.resetModules();
    quality = await loadQuality();

    expect(follow().app.graphicsDevice.maxPixelRatio).toBe(1.25);
  });

  it('장면을 떠나면, 화질을 바꿔도 지운 앱에 손대지 않아야 한다', () => {
    const { app, controller } = follow();
    controller.abort();
    quality.pickSceneQuality('low');

    expect(app.graphicsDevice.maxPixelRatio).toBe(1.75);
    expect(document.documentElement.dataset.sceneQuality).toBeUndefined();
  });
});
