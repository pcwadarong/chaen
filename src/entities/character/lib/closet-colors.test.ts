// @vitest-environment node
import { expect, it } from 'vitest';

import { tintIris, tintSkin } from '@/entities/character/lib/closet-colors';

it('홍채를 파란색으로 바꾸면 갈색 결의 명암은 남고 동공과 하이라이트는 유지된다', () => {
  const pixels = new Uint8ClampedArray([
    41, 23, 31, 255, 255, 255, 250, 255, 98, 46, 21, 255, 215, 142, 50, 255,
  ]);
  tintIris(pixels, 'blue');
  expect(Array.from(pixels.slice(0, 8))).toEqual([41, 23, 31, 255, 255, 255, 250, 255]);
  expect(pixels[10]).toBeGreaterThan(pixels[8]);
  expect(pixels[14]).toBeGreaterThan(pixels[10]);
  expect(pixels[15]).toBe(255);
});

it('피부를 짙게 바꿔도 볼의 붉은 기와 하이라이트, 투명도가 남아야 한다', () => {
  const pixels = new Uint8ClampedArray([
    255, 218, 194, 255, 255, 169, 160, 192, 255, 235, 218, 255,
  ]);
  tintSkin(pixels, 'deep');
  expect(pixels[0]).toBeLessThan(170);
  expect(pixels[4] - pixels[5]).toBeGreaterThan(pixels[0] - pixels[1]);
  expect(pixels[9]).toBeGreaterThan(pixels[1]);
  expect(pixels[7]).toBe(192);
});
