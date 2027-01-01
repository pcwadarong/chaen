// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import {
  loadVillageShapes,
  prepareVillageShapes,
} from '@/widgets/village/model/playcanvas/load-village-shapes';

const build = vi.hoisted(() => vi.fn(() => ({ solid: 'solid', light: 'light' })));
vi.mock('@/widgets/village/model/playcanvas/village-shapes', () => ({ buildVillageShapes: build }));

const input = { glow: '#ffffff', season: 'autumn' } as const;
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('워커를 시작할 수 없으면 같은 계절과 시간대로 마을을 만들어야 한다', async () => {
  vi.stubGlobal('Worker', undefined);
  expect(await loadVillageShapes(input, new AbortController().signal)).toEqual({
    solid: 'solid',
    light: 'light',
  });
  expect(build).toHaveBeenCalledWith(input);
});
it('소품 계산 도중 마을을 떠나도 워커를 끝내고 메인 스레드에서 다시 만들지 않아야 한다', async () => {
  const controller = new AbortController();
  const terminate = vi.fn();
  vi.stubGlobal(
    'Worker',
    class {
      terminate = terminate;
      postMessage = vi.fn();
    },
  );
  const pending = loadVillageShapes(input, controller.signal);
  controller.abort();
  await expect(pending).rejects.toBe(controller.signal.reason);
  expect(terminate).toHaveBeenCalledOnce();
  expect(build).not.toHaveBeenCalled();
});

it('엔진보다 먼저 소품과 건물별 기본 도형을 준비했으면 워커를 다시 시작하지 않아야 한다', async () => {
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
  const { signal } = new AbortController();
  const prepared = prepareVillageShapes(input, signal);
  expect(send).toHaveBeenCalledWith(input);
  expect(await loadVillageShapes(input, signal, prepared)).toEqual(input);
  expect(send).toHaveBeenCalledOnce();
  expect(terminate).toHaveBeenCalledOnce();
  expect(build).not.toHaveBeenCalled();
});
