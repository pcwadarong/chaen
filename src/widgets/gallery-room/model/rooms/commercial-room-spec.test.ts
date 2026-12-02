/* @vitest-environment node */

import { HALL_SLOT_IDS, HALL_WALL_HEIGHT, HALL_WALLS } from '@/entities/gallery/model/hall-walls';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';

const { slots } = COMMERCIAL_ROOM_SPEC;

describe('COMMERCIAL_ROOM_SPEC', () => {
  it('3D 방의 자리를 바꾸면, 관리자 전개도의 순서와 크기도 같아야 한다', () => {
    expect(HALL_SLOT_IDS.commission).toEqual(slots.map(({ id }) => id));

    const slotById = new Map(
      HALL_WALLS.commission.flatMap(wall => wall.slots.map(slot => [slot.id, slot])),
    );
    slots.forEach(({ id, position, size, style }) => {
      expect(slotById.get(id)).toMatchObject({ align: style.align, height: size, width: size });
      expect(slotById.get(id)?.y).toBeCloseTo(HALL_WALL_HEIGHT - position[1]);
    });
  });
});
