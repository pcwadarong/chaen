// @vitest-environment node
import { expect, it } from 'vitest';

import { fitCover, tintPixels } from '@/widgets/project-lab/model/monitor-pixels';

it('세로와 가로 썸네일은 잘리거나 늘어나지 않고 모니터 가운데 놓여야 한다', () => {
  expect(fitCover(240, 480)).toEqual({ x: 21, y: 0, width: 14, height: 28 });
  expect(fitCover(480, 120)).toEqual({ x: 0, y: 7, width: 56, height: 14 });
});

it('도트는 명암과 원색을 살리고 투명도와 무채색을 유지해야 한다', () => {
  const pixels = new Uint8ClampedArray([
    199, 80, 80, 111, 100, 100, 100, 255, 0, 0, 0, 0, 255, 255, 255, 255,
  ]);
  tintPixels(pixels);
  expect(pixels[0] - pixels[1]).toBeGreaterThan(119);
  expect(pixels[3]).toBe(111);
  expect(pixels[4]).toBe(pixels[5]);
  expect(pixels[5]).toBe(pixels[6]);
  expect(Array.from(pixels.slice(8))).toEqual([0, 0, 0, 0, 255, 255, 255, 255]);
});

it('같은 색의 면에는 점무늬가 생기지 않고 회색 경사에는 여덟 단계의 명암만 남아야 한다', () => {
  const pixels = new Uint8ClampedArray(256 * 4);
  for (let n = 0; n < 256; n++) pixels.set([n, n, n, 255], n * 4);
  tintPixels(pixels);
  expect(new Set(pixels.filter((_, i) => i % 4 === 0)).size).toBe(8);
  pixels.fill(128);
  tintPixels(pixels);
  expect(new Set(pixels.filter((_, i) => i % 4 === 0)).size).toBe(1);
});
