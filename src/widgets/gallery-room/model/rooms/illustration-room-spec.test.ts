/* @vitest-environment node */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { HALL_SLOT_IDS, HALL_WALLS } from '@/entities/gallery/model/hall-walls';
import { listTexturePaths } from '@/widgets/gallery-room/model/named-textures';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import { ROOM_TIMES } from '@/widgets/gallery-room/model/room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';

const { slots } = ILLUSTRATION_ROOM_SPEC;

describe('ILLUSTRATION_ROOM_SPEC', () => {
  it('자리마다 작품을 하나씩 걸므로, 자리 이름이 서로 겹치지 않아야 한다', () => {
    const ids = slots.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('관리자 전개도와 같은 자리를 같은 순서로 써야 한다', () => {
    expect(HALL_SLOT_IDS.illustration).toEqual(slots.map(({ id }) => id));
  });

  it('전개도의 자리가 방의 자리와 크기가 같아야 한다', () => {
    const sizeById = new Map<string, number>(slots.map(({ id, size }) => [id, size]));

    HALL_WALLS.illustration
      .flatMap(wall => wall.slots)
      .forEach(({ id, width }) => expect(width).toBe(sizeById.get(id)));
  });

  it('구운 빛은 자리의 순서대로 놓였으므로, 아치 너머 방의 두 자리가 맨 뒤에 있어야 한다', () => {
    expect(slots.slice(-2).map(({ id }) => id)).toEqual(['sub1', 'sub2']);
    slots.slice(-2).forEach(({ position }) => {
      expect(position[2]).toBeLessThan(ILLUSTRATION_ROOM_SPEC.bounds.back);
    });
  });

  it.each(ROOM_TIMES)('%s에 받는 파일이, 모두 public에 있어야 한다', time => {
    const lighting = resolveRoomLighting(ILLUSTRATION_ROOM_SPEC.lighting, time);
    const decor = resolveDecorTexturePaths(ILLUSTRATION_ROOM_SPEC.assets.decor, lighting);
    const files = [
      ILLUSTRATION_ROOM_SPEC.assets.model,
      ILLUSTRATION_ROOM_SPEC.assets.decor.model,
      ...listTexturePaths(resolveRoomTexturePaths(ILLUSTRATION_ROOM_SPEC.assets, lighting)),
      ...(decor ? listTexturePaths(decor) : []),
    ];

    expect(decor).not.toBeNull();
    files.forEach(file => {
      expect(existsSync(path.join(process.cwd(), 'public', file))).toBe(true);
    });
  });
});
