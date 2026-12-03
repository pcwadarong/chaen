/* @vitest-environment node */

import { listTexturePaths } from '@/widgets/gallery-room/model/named-textures';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
  resolveRoomTime,
} from '@/widgets/gallery-room/model/room-lighting';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';

describe('resolveRoomTime', () => {
  it.each([
    [3, 'evening'],
    [4, 'dawn'],
    [6, 'dawn'],
    [7, 'morning'],
    [15, 'morning'],
    [16, 'sunset'],
    [18, 'sunset'],
    [19, 'evening'],
    [23, 'evening'],
    [0, 'evening'],
  ])('방문자의 시계가 %s시이면, %s의 빛이어야 한다', (hour, time) => {
    expect(resolveRoomTime(hour)).toBe(time);
  });

  it('주소로 때를 고르면, 시계와 상관없이 그 때여야 한다', () => {
    expect(resolveRoomTime(12, 'evening')).toBe('evening');
  });

  it('주소의 때가 구운 때가 아니면, 무시하고 시계를 따라야 한다', () => {
    expect(resolveRoomTime(12, 'noon')).toBe('morning');
    expect(resolveRoomTime(12, null)).toBe('morning');
  });
});

describe('resolveRoomLighting', () => {
  it('때를 나누지 않은 방이면, 어느 때든 같은 빛이어야 한다', () => {
    const lighting = { lamp: 1, light: { frames: '/f', props: '/p', room: '/r' } };

    expect(resolveRoomLighting(lighting, 'evening')).toBe(lighting);
    expect(resolveRoomLighting(lighting, 'morning')).toBe(lighting);
  });

  it('때를 나눈 방이면, 그 때의 빛과 램프 세기여야 한다', () => {
    const evening = resolveRoomLighting(ILLUSTRATION_ROOM_SPEC.lighting, 'evening');

    expect(evening.light.room).toContain('.evening.');
    expect(evening.lamp).toBe(1);
  });
});

describe('resolveRoomTexturePaths', () => {
  it('때를 나눈 방이면, 고른 때의 빛과 창밖 그림만 받아야 한다', () => {
    const paths = listTexturePaths(
      resolveRoomTexturePaths(
        ILLUSTRATION_ROOM_SPEC.assets,
        resolveRoomLighting(ILLUSTRATION_ROOM_SPEC.lighting, 'sunset'),
      ),
    );
    const timed = paths.filter(path => /dawn|morning|sunset|evening/.test(path));

    expect(timed.length).toBeGreaterThan(0);
    expect(timed.every(path => path.includes('sunset'))).toBe(true);
    expect(paths).toContain('/textures/illustration_window_sunset.v2.webp');
  });

  it('장식까지 구운 빛은, 장식을 받을 때까지 받지 않아야 한다', () => {
    const lighting = resolveRoomLighting(COMMERCIAL_ROOM_SPEC.lighting, 'morning');
    const decorLight = lighting.light.decor;

    expect(
      listTexturePaths(resolveRoomTexturePaths(COMMERCIAL_ROOM_SPEC.assets, lighting)),
    ).not.toContain(decorLight);
    expect(resolveDecorTexturePaths(COMMERCIAL_ROOM_SPEC.assets.decor, lighting)?.light).toBe(
      decorLight,
    );
  });

  it('창밖 그림이 없는 방이면, 창밖 그림 자리를 비워야 한다', () => {
    const paths = resolveRoomTexturePaths(
      COMMERCIAL_ROOM_SPEC.assets,
      resolveRoomLighting(COMMERCIAL_ROOM_SPEC.lighting, 'morning'),
    );

    expect(paths.backdrop).toBeUndefined();
  });
});
