/* @vitest-environment node */

import {
  createPictureLights,
  createWallLight,
  resolveLightOutput,
  resolveRoomMood,
} from '@/widgets/gallery-room/model/room-lights';
import type { RoomLight, RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';

const BOUNCE = [0.1, 0.1, 0.1] as const;
const createLight = (kind: RoomLight['kind']): RoomLight => ({
  intensity: 2,
  kind,
  position: [0, 0, 0],
  range: 5,
});

describe('resolveRoomMood', () => {
  it('방이 다르게 정한 값만 바뀌고, 나머지는 공통 분위기여야 한다', () => {
    const mood = resolveRoomMood('evening', { evening: { wall: 3 } });

    expect(mood.wall).toBe(3);
    expect(mood.lamp).toBe(resolveRoomMood('evening').lamp);
  });

  it('다른 때에 정한 값은 지금 때에 섞이지 않아야 한다', () => {
    expect(resolveRoomMood('dawn', { evening: { wall: 3 } })).toEqual(resolveRoomMood('dawn'));
  });
});

describe('resolveLightOutput', () => {
  it('볕이 들지 않는 때이면, 볕은 켜지 않아야 한다', () => {
    expect(resolveLightOutput(createLight('sun'), resolveRoomMood('evening'), BOUNCE)).toBeNull();
    expect(
      resolveLightOutput(createLight('sun'), resolveRoomMood('morning'), BOUNCE),
    ).not.toBeNull();
  });

  it('켜고 끄는 등은 켠 채의 세기여야 한다. 밝기는 그리는 쪽이 곱하므로 두 번 곱하면 어두워진다', () => {
    const output = resolveLightOutput(createLight('stand'), resolveRoomMood('morning'), BOUNCE);

    expect(output?.intensity).toBe(2);
  });

  it('등에서 튄 빛이 있으면, 천장에서 내려오는 빛이 그만큼 밝아야 한다', () => {
    const mood = resolveRoomMood('evening');
    const dark = resolveLightOutput(createLight('ceiling'), mood, [0, 0, 0]);
    const lit = resolveLightOutput(createLight('ceiling'), mood, BOUNCE);

    expect(lit?.color[0]).toBeGreaterThan(dark?.color[0] ?? Infinity);
  });
});

describe('벽을 비추는 등', () => {
  it('벽등은 벽 앞에서 벽 아래쪽을 비춰야 한다', () => {
    const { position, target } = createWallLight([3.9, 2.58, 0], -Math.PI / 2, 1);

    expect(position[0]).toBeLessThan(3.9);
    expect(target?.[0]).toBe(3.9);
    expect(target?.[1]).toBeLessThan(2.58);
  });

  it('조명을 다는 액자마다, 그리고 묶음마다 하나씩이어야 한다', () => {
    const { lightBar, slots } = ROOM_SPECS.commission as RoomSpec;
    const groups = lightBar?.groups ?? [];
    const lights = createPictureLights(slots, groups, 1);

    expect(lights).toHaveLength(slots.filter(({ style }) => style.hasLight).length + groups.length);
  });

  it('파티션의 등은 그림자가 없으므로, 파티션 너머 오른쪽 벽까지 닿지 않아야 한다', () => {
    const { bounds, slots } = ROOM_SPECS.commission as RoomSpec;
    const [light] = createPictureLights(
      slots.filter(({ id }) => id === 'partL1'),
      [],
      1,
    );

    expect(bounds.right - light.position[0]).toBeGreaterThan(light.range);
  });
});
