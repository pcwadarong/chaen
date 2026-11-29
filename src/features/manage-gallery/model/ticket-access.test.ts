/* @vitest-environment node */

import { getWorkAccess, setWorkAccess } from '@/features/manage-gallery/model/ticket-access';

const all = { artworkIds: null, hallId: 'illustration' as const };
const some = { artworkIds: ['a', 'b'], hallId: 'commission' as const };

describe('ticket-access', () => {
  it.each([
    ['관 전체를 열면', 'illustration', 'a', 'all'],
    ['고른 작품이면', 'commission', 'a', 'open'],
    ['고르지 않은 작품이면', 'commission', 'z', 'closed'],
    ['허용하지 않은 관이면', 'portfolio', 'a', 'closed'],
  ] as const)('%s, 작품의 상태를 구분해야 한다', (_label, hallId, id, expected) => {
    expect(getWorkAccess([all, some], hallId, id)).toBe(expected);
  });

  it('관 전체를 여는 코드이면, 작품 하나만 닫으려 해도 범위가 바뀌지 않아야 한다', () => {
    expect(setWorkAccess([all], 'illustration', 'a', false)).toEqual([all]);
  });

  it('허용하지 않은 관의 작품을 열면, 그 작품만 열려야 한다', () => {
    expect(setWorkAccess([all], 'portfolio', 'x', true)).toEqual([
      all,
      { artworkIds: ['x'], hallId: 'portfolio' },
    ]);
  });

  it('이미 열린 작품을 다시 열어도, 두 번 담기지 않아야 한다', () => {
    expect(setWorkAccess([some], 'commission', 'a', true)[0].artworkIds).toEqual(['b', 'a']);
  });

  it('마지막 작품을 닫으면, 빈 관이 열려 보이지 않게 관을 빼야 한다', () => {
    const one = { artworkIds: ['a'], hallId: 'commission' as const };

    expect(setWorkAccess([all, one], 'commission', 'a', false)).toEqual([all]);
  });

  it('유일한 관의 마지막 작품을 닫으면, 관 전체로 넓어지지 않고 비어 있어야 한다', () => {
    const one = { artworkIds: ['a'], hallId: 'commission' as const };

    expect(setWorkAccess([one], 'commission', 'a', false)).toEqual([
      { artworkIds: [], hallId: 'commission' },
    ]);
  });
});
