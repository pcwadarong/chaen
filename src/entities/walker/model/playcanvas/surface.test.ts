// @vitest-environment node
import { expect, it } from 'vitest';

import {
  DETAIL_LAYERS,
  encodeSurface,
  FINISH_TAG,
} from '@/entities/walker/model/playcanvas/surface';
import { RESPONSE } from '@/entities/walker/model/playcanvas/surface-response';

it('야외 이끼가 가장 짙어도 마감 번호로 읽히지 않고 마감이 원래 결을 바꾸지 않아야 한다', () => {
  const tags = Object.values(FINISH_TAG);
  expect(new Set(tags).size).toBe(tags.length);
  for (const layer of [undefined, ...DETAIL_LAYERS]) {
    const base = encodeSurface(layer);
    for (const tag of tags) {
      const value = base + tag;
      expect(value).toBeGreaterThan(base + 15);
      expect(value).toBeLessThan(256);
      expect(value >> 5).toBe(base >> 5);
    }
  }
});

it('같은 빛을 받는 천과 나무는 금속보다 광택과 정면 반사가 약해야 한다', () => {
  for (const soft of [RESPONSE.cloth, RESPONSE.wood]) {
    expect(soft.gloss).toBeLessThan(RESPONSE.brass.gloss);
    expect(soft.sheen).toBeLessThan(RESPONSE.iron.sheen);
    expect(soft.specular).toBeLessThan(RESPONSE.brass.specular);
  }
});

it('장작과 나무줄기는 칠한 가구보다 광택과 하늘 반사가 약해야 한다', () => {
  expect(RESPONSE.rawWood.gloss).toBeLessThan(RESPONSE.wood.gloss);
  expect(RESPONSE.rawWood.sheen).toBeLessThan(RESPONSE.wood.sheen);
  expect(RESPONSE.rawWood.rim).toBeLessThan(RESPONSE.wood.rim);
});
