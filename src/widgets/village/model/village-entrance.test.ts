/* @vitest-environment node */

import { findEntrance, PLACE_ENTRIES, PLACE_PAGES } from '@/widgets/village/model/village-entrance';
import { VILLAGE_PLACES, VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

/** 문에서 `ahead`만큼 앞으로 나온 자리입니다. */
const inFrontOf = ({ door, size, x, z }: (typeof VILLAGE_PLACES)[number], ahead: number) => ({
  x: x + door.x,
  z: z + size.halfZ + ahead,
});

describe('findEntrance', () => {
  // 건물 이름이 바뀌어도 기존 길에서 도착하는 곳과 이용할 수 있는 페이지는 그대로입니다.
  it.each([
    {
      direction: '동쪽',
      spot: { x: 21.1, z: 4.4 },
      id: 'lab',
      entry: '/project?lab=1',
      paths: ['/project', '/articles'],
    },
    { direction: '북동쪽', spot: { x: 13.5, z: -10.5 }, id: 'studio', entry: undefined, paths: [] },
  ] as const)(
    '$direction 길의 기존 입구에서는 $id 건물로 들어가고, 글 화면에서는 그 건물의 페이지를 모두 열 수 있어야 한다',
    ({ spot, id, entry, paths }) => {
      expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
      expect(findEntrance(spot, null)).toBe(id);
      expect(PLACE_ENTRIES[id]?.href).toBe(entry);
      expect(PLACE_PAGES[id].map(page => page.href)).toEqual(paths);
    },
  );

  it('아틀리에가 작아지면 문 앞에 새로 생긴 공간까지 걸어가서 안내를 받을 수 있어야 한다', () => {
    const spot = { x: 12.7, z: -11.4 };

    expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    expect(findEntrance(spot, null)).toBe('studio');
  });

  it.each(VILLAGE_PLACES)('$id 문 앞의 걸어갈 수 있는 자리라면, 그 건물을 알려야 한다', place => {
    const spot = inFrontOf(place, 1);

    expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    expect(findEntrance(spot, null)).toBe(place.id);
  });

  it.each(VILLAGE_PLACES)('$id 건물 뒤라면, 들어갈 수 없어야 한다', place => {
    const { size, x, z } = place;

    expect(findEntrance({ x: x + place.door.x, z: z - size.halfZ - 0.5 }, null)).toBeNull();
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

  it('문 앞의 경계에 서 있다면, 들어온 건물의 안내가 그대로 남아야 한다', () => {
    const [place] = VILLAGE_PLACES;
    const edge = inFrontOf(place, 2.5);

    expect(findEntrance(edge, null)).toBeNull();
    expect(findEntrance(edge, place.id)).toBe(place.id);
  });
});
