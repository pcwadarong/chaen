// @vitest-environment node
import { expect, it } from 'vitest';

import { applyInteriorGrain } from '@/widgets/project-lab/model/playcanvas/lab-detail';

it('실내 목재는 원본의 밝기 차이만 살리고 외벽 홈의 법선은 지워야 한다', () => {
  const layer = new Uint8Array(12);
  applyInteriorGrain(
    layer,
    new Uint8ClampedArray([180, 180, 180, 255, 210, 210, 210, 255, 240, 240, 240, 255]),
  );
  expect(layer[2]).toBeLessThan(layer[6]);
  expect(layer[6]).toBe(128);
  expect(layer[10]).toBeGreaterThan(layer[6]);
  for (const i of [0, 4, 8])
    expect([layer[i], layer[i + 1], layer[i + 3]]).toEqual([128, 128, 255]);
});

it('실내 목재를 받지 못해도 외벽의 움푹 팬 결이 남지 않아야 한다', () => {
  const layer = Uint8Array.of(215, 52, 70, 255);
  applyInteriorGrain(layer);
  expect([...layer]).toEqual([128, 128, 128, 255]);
});
