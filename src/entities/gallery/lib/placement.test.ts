/* @vitest-environment node */

import {
  arrangeByPlacement,
  placeWork,
  resolvePlacement,
  unplaceWork,
} from '@/entities/gallery/lib/placement';
import { HALL_SLOT_IDS, HALL_WALLS } from '@/entities/gallery/model/hall-walls';

const arrange = (ids: string[], placement: Record<string, string>) =>
  arrangeByPlacement(ids, 'commission', placement, id => id);

describe('resolvePlacement', () => {
  it('자리를 정한 적이 없으면, 순서대로 걸고 남는 작품은 걸지 않아야 한다', () => {
    const ids = Array.from({ length: 30 }, (_, index) => String(index));
    const placement = resolvePlacement({ placements: {} }, 'commission', ids);

    expect(Object.keys(placement)).toEqual(HALL_SLOT_IDS.commission);
    expect(placement.back1).toBe('0');
  });

  it('지운 작품의 자리는 비우고, 다른 작품을 당겨 오지 않아야 한다', () => {
    const placements = { commission: { back1: 'gone', back2: 'a' } };

    expect(resolvePlacement({ placements }, 'commission', ['a', 'b'])).toEqual({ back2: 'a' });
  });

  it('모두 내려 빈 채로 저장했으면, 순서대로 다시 걸지 않아야 한다', () => {
    expect(resolvePlacement({ placements: { commission: {} } }, 'commission', ['a'])).toEqual({});
  });

  it('없어진 자리나 한 작품이 두 자리에 적혀 있으면, 한 곳에만 걸어야 한다', () => {
    const placements = { commission: { back1: 'a', back2: 'a', oldSlot: 'b' } };

    expect(resolvePlacement({ placements }, 'commission', ['a', 'b'])).toEqual({ back1: 'a' });
  });
});

describe('arrangeByPlacement', () => {
  it('걸린 작품을 자리 순서로 앞에 두고, 나머지는 원래 차례로 뒤에 두어야 한다', () => {
    expect(arrange(['a', 'b', 'c', 'd'], { back1: 'c', right1: 'a' })).toEqual([
      { slotId: 'back1', work: 'c' },
      { slotId: 'right1', work: 'a' },
      { slotId: null, work: 'b' },
      { slotId: null, work: 'd' },
    ]);
  });

  it('볼 수 없는 작품이 걸린 자리가 있어도, 보이는 작품의 자리는 바뀌지 않아야 한다', () => {
    expect(arrange(['b'], { back1: 'hidden', back2: 'b' })).toEqual([
      { slotId: 'back2', work: 'b' },
    ]);
  });
});

describe('자리 옮기기', () => {
  it('걸린 작품끼리 옮기면, 자리를 서로 바꿔야 한다', () => {
    expect(placeWork({ back1: 'a', back2: 'b' }, 'a', 'back2')).toEqual({
      back1: 'b',
      back2: 'a',
    });
  });

  it('벽에 없던 작품을 걸면, 그 자리에 있던 작품은 내려와야 한다', () => {
    expect(placeWork({ back1: 'a' }, 'new', 'back1')).toEqual({ back1: 'new' });
  });

  it('빈 자리로 옮기면, 원래 자리는 비어야 한다', () => {
    expect(placeWork({ back1: 'a' }, 'a', 'back2')).toEqual({ back2: 'a' });
  });

  it('제자리에 다시 걸어도, 그대로여야 한다', () => {
    expect(placeWork({ back1: 'a' }, 'a', 'back1')).toEqual({ back1: 'a' });
  });

  it('내리면, 그 작품의 자리만 비어야 한다', () => {
    expect(unplaceWork({ back1: 'a', back2: 'b' }, 'a')).toEqual({ back2: 'b' });
  });
});

describe('전개도', () => {
  it.each(Object.keys(HALL_WALLS) as (keyof typeof HALL_WALLS)[])(
    '%s 관을 펼치면, 모든 자리가 빠짐없이 한 번씩 벽 안에 있어야 한다',
    hallId => {
      const ids = HALL_WALLS[hallId].flatMap(({ slots, width }) =>
        slots.map(slot => {
          expect(slot.x - slot.width / 2).toBeGreaterThanOrEqual(0);
          expect(slot.x + slot.width / 2).toBeLessThanOrEqual(width);

          return slot.id;
        }),
      );

      expect([...ids].sort()).toEqual([...HALL_SLOT_IDS[hallId]].sort());
    },
  );
});
