// @vitest-environment node
import { expect, it } from 'vitest';

import { createShapeData } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  encodeSurface,
  FINISH_TAG,
  SURFACE_SIZE,
} from '@/entities/walker/model/playcanvas/surface';

it('워커로 옮기는 정점은 긴 축을 따르는 목재 결, 별도 마감 번호와 보정한 법선을 보존해야 한다', () => {
  const batch = createShapeData();
  const shape = {
    positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
    indices: [0, 1, 2],
  };
  batch.add(shape, { color: '#f8a400', scale: [1, 4, 1], surface: 'wood', finish: 'brass' });
  batch.add(shape, { color: '#113355', bulb: 1 });
  const data = batch.pack();
  expect(data.indices).toEqual(Uint32Array.of(0, 1, 2, 3, 4, 5));
  expect(data.colors.slice(0, 4)).toEqual(
    Uint8Array.of(248, 164, 0, encodeSurface('wood') + FINISH_TAG.brass),
  );
  expect(data.colors[15]).toBe(2);
  expect(data.uvs[4]).toBeCloseTo(4 / SURFACE_SIZE.wood);
  expect(data.normals[2]).toBe(1);
  expect(data.positions[7]).toBe(4);
});
