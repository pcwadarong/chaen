// @vitest-environment node
import sharp from 'sharp';
import { expect, it } from 'vitest';

import { INTERIOR_WOOD } from '@/entities/scene/model/interior-maps';
import { DETAIL_LAYERS, DETAIL_URL } from '@/entities/walker/model/playcanvas/surface';

it('공용 재질의 목재 칸에는 평평한 법선과 갤러리 판재 상단 3/4의 명암이 들어 있어야 한다', async () => {
  const image = sharp(`public${DETAIL_URL}`);
  const { width, height } = await image.metadata();
  const cell = width / 3;
  expect(height).toBe(cell * DETAIL_LAYERS.length);
  const top = cell * DETAIL_LAYERS.indexOf('wood') + 16;
  const size = cell - 32;
  const panels = await image
    .extract({ top, left: 0, height: size, width })
    .extractChannel('red')
    .raw()
    .toBuffer();
  const wood = sharp(`public${INTERIOR_WOOD.path}`);
  const source = await wood.metadata();
  const grain = await wood
    .extract({ top: 0, left: 0, height: source.height * 0.75, width: source.width })
    .resize(size, size, { fit: 'fill', kernel: 'linear' })
    .extractChannel('red')
    .raw()
    .toBuffer();
  let error = 0;
  let normal = 0;
  let contrast = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = y * width + x + 16;
      normal = Math.max(
        normal,
        Math.abs(panels[index] - 128),
        Math.abs(panels[index + cell] - 128),
      );
      const tone = panels[index + 2 * cell] - 128;
      const expected = (grain[y * size + x] - 210) * 0.6;
      error += (tone - expected) ** 2;
      contrast += expected ** 2;
    }
  }
  expect(normal).toBeLessThanOrEqual(1);
  expect(error / contrast).toBeLessThan(0.12);
});
