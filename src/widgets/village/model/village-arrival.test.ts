/* @vitest-environment node */

import { SITE_MENU } from '@/entities/scene/model/site-menu';
import {
  findArrivalSpot,
  isLeavingVillage,
  isVillageStop,
} from '@/widgets/village/model/village-arrival';
import { findEntrance } from '@/widgets/village/model/village-entrance';
import { firstExterior } from '@/widgets/village/model/village-exteriors';
import {
  fromPlace,
  toPlace,
  VILLAGE_PLACES,
  VILLAGE_PLAZA,
  VILLAGE_SPAWN,
} from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

describe('findArrivalSpot', () => {
  it.each(SITE_MENU)(
    '$id 메뉴를 고르면, 진입 안내가 뜨는 자리에서 문 한가운데를 바라봐야 한다',
    ({ stop }) => {
      const place = VILLAGE_PLACES.find(place => place.id === stop)!;
      const { heading, x, z } = findArrivalSpot(stop);
      const door = fromPlace(place, { x: place.door.x, z: place.size.halfZ });
      const distance = Math.hypot(door.x - x, door.z - z);

      expect(toPlace(place, { x, z }).x).toBeCloseTo(place.door.x);
      expect(Math.sin(heading)).toBeCloseTo((door.x - x) / distance);
      expect(Math.cos(heading)).toBeCloseTo((door.z - z) / distance);

      expect(pushOut({ x, z }, BODY_RADIUS)).toEqual({ x, z });
      expect(findEntrance({ x, z }, null)).toBe(stop);
    },
  );

  it('로고를 누르면, 마을 어귀를 건너뛰고 광장 가운데에서 갤러리를 바라봐야 한다', () => {
    const spot = findArrivalSpot('plaza');
    expect(spot).toMatchObject({ x: VILLAGE_PLAZA.x, z: VILLAGE_PLAZA.z, heading: Math.PI });
    expect(spot).not.toMatchObject(VILLAGE_SPAWN);
  });
});

describe('isVillageStop', () => {
  it('마을에 없는 자리라면, 받지 않아야 한다', () => {
    expect(isVillageStop('nowhere')).toBe(false);
  });
});

describe('firstExterior', () => {
  it('가로수길에서는 사무실, 광장에서는 다리 건너 갤러리를 먼저 받아야 한다', () => {
    expect(firstExterior()).toBe('office');
    expect(firstExterior('plaza')).toBe('gallery');
  });
  it('실내에서 돌아오면 직전 건물을, 새 목적지가 있으면 그 건물을 먼저 받아야 한다', () => {
    expect(firstExterior(undefined, 'lab')).toBe('lab');
    expect(firstExterior('board', 'lab')).toBe('board');
  });
});

describe('isLeavingVillage', () => {
  it.each([
    ['다른 페이지로 가면, 떠나는', '/ko/resume', '', true],
    ['글로 보는 홈으로 가면, 떠나는', '/ko', '?reading=1', true],
    ['3D 메뉴로 다른 건물 앞에 가면, 머무는', '/ko', '?at=gallery&from=gallery', false],
    ['주소에서 자리만 지우면, 머무는', '/ko', '?from=gallery', false],
  ])('%s 것으로 봐야 한다', (_, pathname, search, expected) => {
    expect(isLeavingVillage({ pathname: '/ko', search: '?at=lab' }, { pathname, search })).toBe(
      expected,
    );
  });
});
