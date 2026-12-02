/* @vitest-environment node */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { listTexturePaths } from '@/widgets/gallery-room/model/named-textures';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import { ROOM_TIMES } from '@/widgets/gallery-room/model/room-spec';
import { WHIMSICAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/whimsical-room-spec';

const { slots } = WHIMSICAL_ROOM_SPEC;

describe('WHIMSICAL_ROOM_SPEC', () => {
  it('자리마다 작품을 하나씩 걸므로, 자리 이름이 서로 겹치지 않아야 한다', () => {
    const ids = slots.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('구운 빛은 자리의 순서대로 놓였으므로, 아치 너머 방의 두 자리가 맨 뒤에 있어야 한다', () => {
    expect(slots.slice(-2).map(({ id }) => id)).toEqual(['sub1', 'sub2']);
    slots.slice(-2).forEach(({ position }) => {
      expect(position[2]).toBeLessThan(WHIMSICAL_ROOM_SPEC.bounds.back);
    });
  });

  it.each(ROOM_TIMES)('%s에 받는 파일이, 모두 public에 있어야 한다', time => {
    const lighting = resolveRoomLighting(WHIMSICAL_ROOM_SPEC.lighting, time);
    const decor = resolveDecorTexturePaths(WHIMSICAL_ROOM_SPEC.assets.decor, lighting);
    const files = [
      WHIMSICAL_ROOM_SPEC.assets.model,
      WHIMSICAL_ROOM_SPEC.assets.decor.model,
      ...listTexturePaths(resolveRoomTexturePaths(WHIMSICAL_ROOM_SPEC.assets, lighting)),
      ...(decor ? listTexturePaths(decor) : []),
    ];

    expect(decor).not.toBeNull();
    files.forEach(file => {
      expect(existsSync(path.join(process.cwd(), 'public', file))).toBe(true);
    });
  });
});
