// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import { INTERIOR_WOOD } from '@/entities/scene/model/interior-maps';
import { loadBitmap } from '@/entities/scene/model/playcanvas/load-room-files';
import { loadDetail } from '@/entities/walker/model/playcanvas/create-detail';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { DETAIL_LAYERS } from '@/entities/walker/model/playcanvas/surface';

vi.mock('@/entities/scene/model/playcanvas/load-room-files', () => ({
  loadBitmap: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('로딩 실패 후에는 다시 시도하고 마을과 실내는 원본을 바꾸지 않고 갤러리 나뭇결을 공유해야 한다', async () => {
  const signal = new AbortController().signal;
  const request = vi
    .fn()
    .mockRejectedValueOnce(new Error())
    .mockResolvedValue({ ok: true, blob: async () => new Blob() });
  const cell = 34;
  const width = cell * 3;
  const close = vi.fn();
  const context = {
    drawImage: vi.fn(),
    getImageData: () => {
      const data = new Uint8ClampedArray(width * cell * 4);
      for (let panel = 0; panel < 3; panel += 1) {
        const start = (width * 16 + 16 + panel * cell) * 4;
        data[start] = panel + 1;
        data[start + 4] = panel + 4;
        data[start + width * 4] = panel + 7;
      }
      return { data };
    },
  };
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('createImageBitmap', async () => ({ width, close }));
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  expect((await loadDetail(signal)).size).toBe(1);
  const outdoor = await loadDetail(signal);
  const release = vi.fn();
  vi.mocked(loadBitmap)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValue({ width: 4, height: 4, close: release } as unknown as ImageBitmap);
  const fallback = await loadRoomDetail(signal);
  const indoor = await loadRoomDetail(signal);
  const again = await loadDetail(signal);
  const wood = DETAIL_LAYERS.indexOf('wood');
  expect([...outdoor.layers[wood].slice(0, 12)]).toEqual([
    1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255,
  ]);
  expect(fallback.layers[wood][2]).toBe(128);
  expect(indoor.layers[wood][2]).not.toBe(128);
  expect(await loadRoomDetail(signal)).toBe(indoor);
  expect(loadBitmap).toHaveBeenCalledWith(INTERIOR_WOOD.path, signal);
  expect(loadBitmap).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(1);
  expect(again.layers[wood]).toBe(outdoor.layers[wood]);
  expect(request).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledTimes(1);
});
