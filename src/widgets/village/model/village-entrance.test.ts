/* @vitest-environment node */

import {
  findEntrance,
  findVillageReadingHref,
  PLACE_ENTRIES,
  PLACE_PAGES,
} from '@/widgets/village/model/village-entrance';
import {
  fromPlace,
  VILLAGE_PLACES,
  VILLAGE_PLAZA,
  VILLAGE_SPAWN,
  type VillagePlace,
} from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

/** 문에서 `ahead`만큼 앞으로 나온 자리입니다. */
const inFrontOf = (place: VillagePlace, ahead: number) =>
  fromPlace(place, { x: place.door.x, z: place.size.halfZ + ahead });

describe('findEntrance', () => {
  it.each([
    {
      direction: '동쪽',
      id: 'lab',
      entry: '/project?lab=1',
      paths: ['/project', '/articles'],
    },
    { direction: '서쪽', id: 'studio', entry: undefined, paths: [] },
  ] as const)(
    '$direction 길의 $id 문 앞에서는 해당 건물을 안내하고 글 화면의 연결 페이지를 유지해야 한다',
    ({ id, entry, paths }) => {
      const place = VILLAGE_PLACES.find(place => place.id === id)!;
      const spot = inFrontOf(place, 1.5);
      expect(Math.sign(spot.x - VILLAGE_PLAZA.x)).toBe(id === 'lab' ? 1 : -1);
      expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
      expect(findEntrance(spot, null)).toBe(id);
      expect(PLACE_ENTRIES[id]?.href).toBe(entry);
      expect(PLACE_PAGES[id].map(page => page.href)).toEqual(paths);
    },
  );

  it('아틀리에가 작아지면 문 앞에 새로 생긴 공간까지 걸어가서 안내를 받을 수 있어야 한다', () => {
    const studio = VILLAGE_PLACES.find(place => place.id === 'studio')!;
    const spot = fromPlace(studio, { x: studio.door.x, z: 3.1 });

    expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    expect(findEntrance(spot, null)).toBe('studio');
  });

  it.each(VILLAGE_PLACES)('$id 문 앞의 걸어갈 수 있는 자리라면, 그 건물을 알려야 한다', place => {
    const spot = inFrontOf(place, 1);

    expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    expect(findEntrance(spot, null)).toBe(place.id);
  });

  it.each(VILLAGE_PLACES)('$id 건물 뒤라면, 들어갈 수 없어야 한다', place => {
    const behind = fromPlace(place, { x: place.door.x, z: -place.size.halfZ - 0.5 });
    expect(findEntrance(behind, null)).toBeNull();
  });

  it('갤러리 정면에서는 중앙문 앞에서만 입장을 안내하고 양쪽 창 앞에서는 안내하지 않아야 한다', () => {
    const gallery = VILLAGE_PLACES.find(place => place.id === 'gallery');
    assert.isDefined(gallery);
    const { x, z } = inFrontOf(gallery, 0.6);

    expect(findEntrance({ x, z }, null)).toBe('gallery');
    for (const offset of [-4, 4]) {
      const window = { x: x + offset, z };
      expect(pushOut(window, BODY_RADIUS)).toEqual(window);
      expect(findEntrance(window, null)).toBeNull();
    }
  });

  it('처음 서는 자리라면, 아무 건물도 알리지 않아야 한다', () => {
    expect(findEntrance(VILLAGE_SPAWN, null)).toBeNull();
  });

  it.each(VILLAGE_PLACES)(
    '$id 문 앞의 경계라면, 들어온 건물의 안내가 그대로 남아야 한다',
    place => {
      const edge = inFrontOf(place, 2.5);

      expect(findEntrance(edge, null)).toBeNull();
      expect(findEntrance(edge, place.id)).toBe(place.id);
    },
  );
});

describe('findVillageReadingHref', () => {
  it.each([
    ['아무것도 고르지 않고 걷는 중이면, 홈을', null, null, null, '/?reading=1'],
    ['걸어서 사무실 앞에 섰으면, 이력을', null, 'office', 'office', '/resume'],
    ['건물 앞을 떠났으면, 다시 홈을', null, null, 'office', '/?reading=1'],
    ['메뉴로 프로젝트를 골랐으면, 프로젝트를', 'project', 'lab', 'lab', '/project'],
    ['같은 건물이라도 기록을 골랐으면, 기록을', 'articles', 'lab', 'lab', '/articles'],
    ['고른 건물 앞에서 조금 떨어져도, 고른 페이지를', 'articles', null, 'lab', '/articles'],
    [
      '고른 뒤 갤러리까지 걸어갔으면, 갤러리를',
      'project',
      'gallery',
      'gallery',
      '/gallery?reading=1',
    ],
    ['고른 곳을 두고 다른 건물을 들렀다 떠났으면, 홈을', 'project', null, 'gallery', '/?reading=1'],
    ['페이지가 없는 아틀리에 앞이면, 홈을', null, 'studio', 'studio', '/?reading=1'],
  ] as const)('%s 열어야 한다', (_, from, near, last, expected) => {
    expect(findVillageReadingHref(from, near, last)).toBe(expected);
  });
});
