// @vitest-environment node
import { expect, it } from 'vitest';

import { contactShade } from '@/widgets/village/model/playcanvas/create-ground';
import { VILLAGE_SIGNPOST, VILLAGE_TREES } from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';
import { VILLAGE_SOLIDS } from '@/widgets/village/model/village-solids';

/** 카메라가 잎이나 판을 피하도록 등록한 실제 물체로 그늘을 비교합니다. */
const shadeAt = ({ x, z }: Spot) => {
  const solid = VILLAGE_SOLIDS.find(item => item.x === x && item.z === z);
  if (solid?.kind !== 'circle' || !solid.crown) throw new Error('나무 또는 이정표가 필요합니다.');
  return { spring: contactShade(solid, 'spring'), summer: contactShade(solid, 'summer') };
};

it('여름이면 나무 그늘만 봄보다 넓고 짙어지고 이정표 그늘은 그대로여야 한다', () => {
  const tree = shadeAt(VILLAGE_TREES[0]);
  expect(tree.summer.radius).toBeGreaterThan(tree.spring.radius);
  expect(tree.summer.opacity).toBeGreaterThan(tree.spring.opacity);
  const sign = shadeAt(VILLAGE_SIGNPOST);
  expect(sign.summer).toEqual(sign.spring);
});
