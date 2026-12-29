// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import { loadVillageShapes } from '@/widgets/village/model/playcanvas/load-village-shapes';

const build = vi.hoisted(() => vi.fn(() => ({ solid: 'solid', light: 'light' })));
vi.mock('@/widgets/village/model/playcanvas/village-shapes', () => ({ buildVillageShapes: build }));
const input = { placed: new Set<'lab'>(['lab']), glow: '#ffffff' };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('워커를 시작할 수 없으면 같은 건물과 시간대로 마을을 만들어야 한다', async () => {
  vi.stubGlobal('Worker', undefined);
  expect(await loadVillageShapes(Promise.resolve(input), new AbortController().signal)).toEqual({
    solid: 'solid',
    light: 'light',
  });
  expect(build).toHaveBeenCalledWith(input);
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
  const pending = loadVillageShapes(new Promise<typeof input>(() => {}), controller.signal);
  controller.abort();
  await expect(pending).rejects.toBe(controller.signal.reason);
  expect(terminate).toHaveBeenCalledOnce();
  expect(build).not.toHaveBeenCalled();
});

it('외관을 기다리는 동안 워커를 시작하고 배치 결과가 정해진 뒤에만 소품을 요청해야 한다', async () => {
  const start = vi.fn();
  const send = vi.fn();
  const terminate = vi.fn();
  const result = { solid: 'solid', light: 'light' };
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        start();
      }
      terminate = terminate;
      onmessage?: (event: { data: typeof result }) => void;
      postMessage(payload: unknown) {
        send(payload);
        this.onmessage?.({ data: result });
      }
    },
  );
  const pending = loadVillageShapes(Promise.resolve(input), new AbortController().signal);
  expect(start).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
  expect(await pending).toBe(result);
  expect(send).toHaveBeenCalledWith(input);
  expect(terminate).toHaveBeenCalledOnce();
  expect(build).not.toHaveBeenCalled();
});
