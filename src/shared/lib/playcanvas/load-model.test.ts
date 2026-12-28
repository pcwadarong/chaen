/* @vitest-environment node */

import type { AppBase } from 'playcanvas';
import { describe, expect, it, vi } from 'vitest';

import { loadModel } from '@/shared/lib/playcanvas/load-model';

type OnLoad = (error: string | null, asset?: unknown) => void;

/** 모델을 받은 순간을 테스트가 정하는 앱입니다. */
const createApp = () => {
  const loadFromUrl = vi.fn<(path: string, type: string, onLoad: OnLoad) => void>();
  return {
    app: { assets: { loadFromUrl } } as unknown as AppBase,
    finish: (...result: Parameters<OnLoad>) => loadFromUrl.mock.calls[0][2](...result),
    loadFromUrl,
  };
};

describe('loadModel', () => {
  it('모델을 받으면, 장면에 놓을 모델을 돌려줘야 한다', async () => {
    const { app, finish } = createApp();
    const entity = {};
    const model = loadModel(app, '/room.glb', new AbortController().signal);
    finish(null, { resource: { instantiateRenderEntity: () => entity } });

    await expect(model).resolves.toBe(entity);
  });

  it('모델을 받지 못하면, 파일 주소를 담은 오류를 내야 한다', async () => {
    const { app, finish } = createApp();
    const model = loadModel(app, '/room.glb', new AbortController().signal);
    finish('404');

    await expect(model).rejects.toThrow('/room.glb');
  });

  it('받는 동안 떠나면, 엔진의 응답 없이도 떠난 이유로 끝나야 한다', async () => {
    const { app } = createApp();
    const controller = new AbortController();
    const model = loadModel(app, '/room.glb', controller.signal);
    const reason = new Error('떠남');
    controller.abort(reason);

    await expect(model).rejects.toBe(reason);
  });

  it('떠난 뒤 모델이 늦게 도착하면, 장면에 놓을 모델을 만들지 않아야 한다', async () => {
    const { app, finish } = createApp();
    const controller = new AbortController();
    const model = loadModel(app, '/room.glb', controller.signal);
    const instantiateRenderEntity = vi.fn();
    controller.abort('떠남');
    finish(null, { resource: { instantiateRenderEntity } });

    await expect(model).rejects.toBe('떠남');
    expect(instantiateRenderEntity).not.toHaveBeenCalled();
  });

  it('이미 떠났으면, 모델을 요청하지 않아야 한다', async () => {
    const { app, loadFromUrl } = createApp();

    await expect(loadModel(app, '/room.glb', AbortSignal.abort('떠남'))).rejects.toBe('떠남');
    expect(loadFromUrl).not.toHaveBeenCalled();
  });
});
