/* @vitest-environment node */
import { expect, it } from 'vitest';

import { wallRuns } from '@/widgets/gallery-room/model/playcanvas/room-trim';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

it('뒷벽의 나무 몰딩은 아치 통로를 비우고, 통로가 없는 방은 양쪽 벽까지 이어져야 한다', () => {
  const back = wallRuns(ILLUSTRATION_ROOM_SPEC).filter(run => run.turn === 0);
  const { left, right } = ILLUSTRATION_ROOM_SPEC.bounds;
  expect(back.map(({ from, to }) => [from, to])).toEqual([
    [left, 1.19],
    [3.1, right],
  ]);
  const wall = wallRuns(PHOTO_ROOM_SPEC).filter(run => run.turn === 0);
  expect(wall).toEqual([
    expect.objectContaining({
      from: PHOTO_ROOM_SPEC.bounds.left,
      to: PHOTO_ROOM_SPEC.bounds.right,
    }),
  ]);
});
