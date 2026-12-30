import { afterEach, expect, it, vi } from 'vitest';

import { createMonitorCovers } from '@/widgets/project-lab/model/playcanvas/monitor-cover';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('디스켓을 바꾼 뒤 도착한 이전 표지는 다시 고를 때만 쓰고 장면을 떠난 뒤에는 그리지 않아야 한다', async () => {
  const complete: Array<() => void> = [];
  const decode = vi.fn(() => new Promise<void>(resolve => complete.push(resolve)));
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 360;
      naturalHeight = 240;
      decode = decode;
    },
  );
  const putImageData = vi.fn();
  const canvas = document.createElement('canvas');
  Object.defineProperty(canvas, 'getContext', {
    value: () => ({
      drawImage: vi.fn(),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      putImageData,
    }),
  });
  vi.spyOn(document, 'createElement').mockReturnValue(canvas);
  const paint = vi.fn();
  const covers = createMonitorCovers(paint);
  covers.select('/a.jpg');
  covers.select('/a.jpg');
  covers.select('/b.jpg');
  complete[0]();
  await vi.waitFor(() => expect(putImageData).toHaveBeenCalledOnce());
  expect(paint).not.toHaveBeenCalled();
  covers.select('/a.jpg');
  expect(covers.current).toBe(canvas);
  expect(decode).toHaveBeenCalledTimes(2);
  covers.select('/b.jpg');
  covers.dispose();
  complete[1]();
  await vi.waitFor(() => expect(putImageData).toHaveBeenCalledTimes(2));
  expect(paint).not.toHaveBeenCalled();
});
