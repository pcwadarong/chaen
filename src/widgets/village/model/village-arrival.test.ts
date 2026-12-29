/* @vitest-environment node */

import { SITE_MENU } from '@/entities/scene/model/site-menu';
import { findArrivalSpot, isVillageStop } from '@/widgets/village/model/village-arrival';
import { findEntrance } from '@/widgets/village/model/village-entrance';
import { VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

describe('findArrivalSpot', () => {
  it.each(SITE_MENU)(
    '$id 메뉴를 고르면, 무엇에도 끼지 않고 들어가는 버튼이 보이는 문 앞에 서야 한다',
    ({ stop }) => {
      const { x, z } = findArrivalSpot(stop);

      expect(pushOut({ x, z }, BODY_RADIUS)).toEqual({ x, z });
      expect(findEntrance({ x, z }, null)).toBe(stop);
    },
  );

  it('로고를 누르면, 처음 서는 광장에 서야 한다', () => {
    expect(findArrivalSpot('plaza')).toMatchObject(VILLAGE_SPAWN);
  });
});

describe('isVillageStop', () => {
  it('마을에 없는 자리라면, 받지 않아야 한다', () => {
    expect(isVillageStop('nowhere')).toBe(false);
  });
});
