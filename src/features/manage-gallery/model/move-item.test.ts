/* @vitest-environment node */

import { moveItem } from '@/features/manage-gallery/model/move-item';

describe('moveItem', () => {
  it.each([
    ['뒤로 옮기면', 0, 2, ['b', 'c', 'a', 'd']],
    ['앞으로 옮기면', 3, 1, ['a', 'd', 'b', 'c']],
    ['같은 자리면', 1, 1, ['a', 'b', 'c', 'd']],
    ['범위 밖이면', 1, 9, ['a', 'b', 'c', 'd']],
    ['음수 자리면', 0, -1, ['a', 'b', 'c', 'd']],
  ])('%s, 나머지 순서를 지킨 결과여야 한다', (_label, from, to, expected) => {
    expect(moveItem(['a', 'b', 'c', 'd'], from, to)).toEqual(expected);
  });
});
