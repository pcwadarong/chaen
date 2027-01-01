// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import { loadVillageShapes } from '@/widgets/village/model/playcanvas/load-village-shapes';

const build = vi.hoisted(() => vi.fn(() => ({ solid: 'solid', light: 'light' })));
vi.mock('@/widgets/village/model/playcanvas/village-shapes', () => ({ buildVillageShapes: build }));
const placed = new Set<'lab'>(['lab']);
const glow = '#ffffff';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('워커를 시작할 수 없으면 같은 건물과 시간대로 마을을 만들어야 한다', async () => {
  vi.stubGlobal('Worker', undefined);
  expect(
    await loadVillageShapes(Promise.resolve({ placed }), glow, new AbortController().signal),
  ).toEqual({
    solid: 'solid',
    light: 'light',
  });
  expect(build).toHaveBeenCalledWith({ placed, glow });
});
it('외관을 받기 전에 마을을 떠나도 워커를 끝내고 메인 스레드에서 다시 만들지 않아야 한다', async () => {
  const controller = new AbortController();
  const terminate = vi.fn();
  vi.stubGlobal(
    'Worker',
    class {
      terminate = terminate;
      postMessage = vi.fn();
    },
  );
  const pending = loadVillageShapes(new Promise<never>(() => {}), glow, controller.signal);
  controller.abort();
  await expect(pending).rejects.toBe(controller.signal.reason);
  expect(terminate).toHaveBeenCalledOnce();
  expect(build).not.toHaveBeenCalled();
});

it.each([true, false])(
  '외관을 받는 동안 소품을 계산하고 외관이 누락된 경우에만 대체 건물을 포함해 다시 계산해야 한다 (누락 %s)',
  async missing => {
    const send = vi.fn();
    const terminate = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        terminate = terminate;
        onmessage?: (event: { data: unknown }) => void;
        postMessage(payload: unknown) {
          send(payload);
          this.onmessage?.({ data: payload });
        }
      },
    );
    const all = new Set(['gallery', 'board', 'lab', 'studio', 'office'] as const);
    const actual = missing ? placed : all;
    const pending = loadVillageShapes(
      Promise.resolve({ placed: actual }),
      glow,
      new AbortController().signal,
    );
    expect(send).toHaveBeenCalledWith({ placed: all, glow });
    expect(await pending).toEqual({ placed: actual, glow });
    expect(send).toHaveBeenCalledTimes(missing ? 2 : 1);
    expect(terminate).toHaveBeenCalledTimes(missing ? 2 : 1);
    expect(build).not.toHaveBeenCalled();
  },
);
