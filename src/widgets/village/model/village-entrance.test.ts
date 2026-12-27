/* @vitest-environment node */

import { findEntrance } from '@/widgets/village/model/village-entrance';
import { VILLAGE_PLACES, VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';
import { BODY_RADIUS } from '@/widgets/village/model/village-walk';

/** 문에서 `ahead`만큼 앞으로 나온 자리입니다. */
const inFrontOf = ({ door, size, x, z }: (typeof VILLAGE_PLACES)[number], ahead: number) => ({
  x: x + door.x,
  z: z + size.halfZ + ahead,
});

describe('findEntrance', () => {
  it.each(VILLAGE_PLACES)('$id 문 앞의 걸어갈 수 있는 자리라면, 그 건물을 알려야 한다', place => {
    const spot = inFrontOf(place, 1);

    expect(pushOut(spot, BODY_RADIUS)).toEqual(spot);
    expect(findEntrance(spot, null)).toBe(place.id);
  });

  it.each(VILLAGE_PLACES)('$id 건물 뒤라면, 들어갈 수 없어야 한다', place => {
    const { size, x, z } = place;

    expect(findEntrance({ x: x + place.door.x, z: z - size.halfZ - 0.5 }, null)).toBeNull();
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
