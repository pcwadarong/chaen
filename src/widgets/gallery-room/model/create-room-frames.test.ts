/* @vitest-environment node */

import { describe, expect, it } from 'vitest';

import { createFramesGeometry } from '@/widgets/gallery-room/model/create-room-frames';
import { resolveFrame } from '@/widgets/gallery-room/model/room-layout';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

describe('createFramesGeometry', () => {
  it('틀이 모서리를 깎는 폭보다 가늘어도, 틀의 어떤 점도 액자 바깥으로 나가지 않아야 한다', () => {
    const print = PHOTO_ROOM_SPEC.slots.find(slot => slot.id === 'wall1');
    if (!print) throw new Error('사진 벽 자리가 없습니다.');
    // 벽에 닿는 면의 가운데를 원점에 두고 돌리지 않아, 점의 x, y가 곧 액자 안의 위치가 됩니다.
    const slot = { ...print, position: [0, 0, 0] as const, rotationY: 0 };
    const frame = resolveFrame(slot);

    const positions = createFramesGeometry([slot], [frame]).getAttribute('position');
    for (let index = 0; index < positions.count; index += 1) {
      expect(Math.abs(positions.getX(index))).toBeLessThanOrEqual(frame.width / 2 + 1e-6);
      expect(Math.abs(positions.getY(index) - frame.offsetY)).toBeLessThanOrEqual(
        frame.height / 2 + 1e-6,
      );
    }
  });
});
