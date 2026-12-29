/* @vitest-environment node */

import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createWalker, stepWalker } from '@/entities/walker/model/walk';
import type { RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import {
  createNearbyFinder,
  createRoomGround,
  createRoomWalkStep,
  keepInRoom,
  resolveViewingSpot,
  ROOM_PACE,
} from '@/widgets/gallery-room/model/room-walk';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';

const FRAME = 1 / 60;
const GRID = 0.05;
const BODY_RADIUS = 0.24;
const toKey = (x: number, z: number) => `${Math.round(x / GRID)},${Math.round(z / GRID)}`;

/** 들어온 자리에서 걸어갈 수 있는 자리를 모두 찾습니다. */
const findReachable = (spec: RoomSpec) => {
  const { x, z } = spec.walk.spawn;
  const seen = new Set([toKey(x, z)]);
  const queue = [{ x, z }];
  for (let spot = queue.pop(); spot; spot = queue.pop())
    for (const [stepX, stepZ] of [
      [GRID, 0],
      [-GRID, 0],
      [0, GRID],
      [0, -GRID],
    ]) {
      const next = { x: spot.x + stepX, z: spot.z + stepZ };
      const kept = keepInRoom(spec, next);
      if (Math.hypot(kept.x - next.x, kept.z - next.z) > 1e-6) continue;
      if (seen.has(toKey(next.x, next.z))) continue;
      seen.add(toKey(next.x, next.z));
      queue.push(next);
    }

  return seen;
};

/** 몸이 가구에 겹친 깊이(m)입니다. 밀어내는 코드를 쓰지 않고 가구의 자리에서 바로 잽니다. */
const measureOverlap = ({ walk }: RoomSpec, { x, z }: { x: number; z: number }) =>
  Math.max(
    ...walk.solids.map(solid =>
      'radius' in solid
        ? solid.radius + BODY_RADIUS - Math.hypot(x - solid.x, z - solid.z)
        : Math.min(
            solid.halfX + BODY_RADIUS - Math.abs(x - solid.x),
            solid.halfZ + BODY_RADIUS - Math.abs(z - solid.z),
          ),
    ),
  );

describe.each(Object.entries(ROOM_SPECS) as [string, RoomSpec][])('%s 방에서 걷기', (_, spec) => {
  it('들어와서 서는 자리가 가구나 벽에 겹치지 않아야 한다', () => {
    expect(keepInRoom(spec, spec.walk.spawn)).toEqual(spec.walk.spawn);
  });

  it('들어온 자리에서 입구 쪽으로 1.4m 이상 걸을 수 있어야 한다', () => {
    const { x, z } = spec.walk.spawn;
    const entrance = { x, z: z + 1.4 };
    expect(keepInRoom(spec, entrance)).toEqual(entrance);
  });

  it('들어온 자리에서는 나가지 않고, 문간까지 걸어가 앞으로 나갈 수 있어야 한다', () => {
    const { doorway, spawn } = spec.walk;
    const reachable = findReachable(spec);
    const inside = { x: doorway.x, z: doorway.from + 0.5 };

    expect(spawn.z + BODY_RADIUS).toBeLessThan(doorway.from);
    expect(reachable.has(toKey(inside.x, inside.z))).toBe(true);
    expect(isSteppingOut(doorway, { heading: 0, ...inside }, true)).toBe(true);
  });

  it('모든 그림 앞까지 걸어갈 수 있고, 거기 서면 볼 것이 있어야 한다', () => {
    const reachable = findReachable(spec);
    const findNearby = createNearbyFinder(spec, spec.slots);

    spec.slots.forEach(slot => {
      const { x, z } = resolveViewingSpot(spec, slot);
      const isReachable = [-2, -1, 0, 1, 2].some(across =>
        [-2, -1, 0, 1, 2].some(along => reachable.has(toKey(x + across * GRID, z + along * GRID))),
      );

      expect(isReachable, slot.id).toBe(true);
      expect(findNearby({ heading: slot.rotationY + Math.PI, x, z }, null, true), slot.id).not.toBe(
        null,
      );
    });
  });

  it('어느 쪽으로 오래 달려도 방 밖이나 가구 속으로 들어가지 않아야 한다', () => {
    const { bounds, walk } = spec;
    const ground = createRoomGround(spec);

    for (let turn = 0; turn < 16; turn += 1) {
      const angle = (turn / 16) * Math.PI * 2;
      const walker = createWalker({ ...walk.spawn, heading: 0 }, 0);
      const move = { x: Math.sin(angle), z: Math.cos(angle) };
      for (let frame = 0; frame < 240; frame += 1) {
        stepWalker(walker, { isRunning: true, jump: false, move }, FRAME, ground, ROOM_PACE);
        expect(measureOverlap(spec, walker), `${turn}번째 방향`).toBeLessThan(0.001);
      }

      expect(walker.x).toBeGreaterThan(bounds.left);
      expect(walker.x).toBeLessThan(bounds.right);
      expect(walker.z).toBeGreaterThan(bounds.back);
      expect(walker.z).toBeLessThanOrEqual(walk.doorway.to);
    }
  });
});

describe('createNearbyFinder', () => {
  const { figure, slots } = COMMERCIAL_ROOM_SPEC;
  const findNearby = createNearbyFinder(COMMERCIAL_ROOM_SPEC, slots);
  const { spawn } = COMMERCIAL_ROOM_SPEC.walk;

  it('그림에서 멀면, 아무것도 고르지 않아야 한다', () => {
    expect(findNearby({ ...spawn, heading: Math.PI }, null, true)).toBe(null);
  });

  it('벽에 바짝 붙어 서도, 앞에 있는 그림을 골라야 한다', () => {
    const index = slots.findIndex(({ rotationY }) => rotationY === Math.PI / 2);
    const [x, , z] = slots[index].position;
    const spot = keepInRoom(COMMERCIAL_ROOM_SPEC, { x, z });

    expect(findNearby({ ...spot, heading: -Math.PI / 2 }, null, true)).toBe(index);
  });

  it('칸막이 반대쪽에 서면, 건너편 면의 그림을 고르지 않아야 한다', () => {
    const left = slots.find(({ id }) => id === 'partL1');
    if (!left) throw new Error('칸막이 왼쪽 면의 자리가 없습니다.');
    // 오른쪽 면이 비어 있으면 왼쪽 면의 그림이 가장 가깝습니다.
    const findLeft = createNearbyFinder(COMMERCIAL_ROOM_SPEC, [left]);
    const [, , z] = left.position;

    expect(findLeft({ heading: -Math.PI / 2, x: 1.95, z }, null, true)).toBe(null);
    expect(findLeft({ heading: Math.PI / 2, x: 1.1, z }, null, true)).toBe(0);
  });

  it('피규어 옆에서는, 장식이 놓인 뒤에만 피규어를 골라야 한다', () => {
    const [x, , z] = figure.position;
    const spot = keepInRoom(COMMERCIAL_ROOM_SPEC, { x: x - 0.1, z: z + 0.9 });
    const heading = Math.atan2(x - spot.x, z - spot.z);

    expect(findNearby({ ...spot, heading }, null, false)).not.toBe('figure');
    expect(findNearby({ ...spot, heading }, null, true)).toBe('figure');
  });
});

describe('로비와 전시실의 걷기 갱신', () => {
  it('처음 선 자리와 동작을 마친 자리에서는 추가 화면을 요청하거나 충돌을 다시 계산하지 않아야 한다', () => {
    const walker = createWalker({ ...COMMERCIAL_ROOM_SPEC.walk.spawn, heading: 0 }, 0);
    const ground = createRoomGround(COMMERCIAL_ROOM_SPEC);
    const pushOut = vi.spyOn(ground, 'pushOut');
    const step = createRoomWalkStep(walker, ground);
    expect(step(FRAME, 0, null, false)).toBe(false);
    expect(pushOut).not.toHaveBeenCalled();

    expect(step(FRAME, 0, { x: 0, y: 1, isRunning: false }, false)).toBe(true);
    expect(walker.z).toBeLessThan(COMMERCIAL_ROOM_SPEC.walk.spawn.z);
    expect(step(FRAME, 0, null, false)).toBe(true);
    for (let i = 0; i < 120; i++) step(FRAME, 0, null, false);
    pushOut.mockClear();
    expect(step(FRAME, 0, null, false)).toBe(false);
    expect(pushOut).not.toHaveBeenCalled();
  });

  it('제자리에서 점프하면 착지하고 눌림이 가라앉을 때까지 화면을 갱신해야 한다', () => {
    const walker = createWalker({ ...COMMERCIAL_ROOM_SPEC.walk.spawn, heading: 0 }, 0);
    const step = createRoomWalkStep(walker, createRoomGround(COMMERCIAL_ROOM_SPEC));
    expect(step(FRAME, 0, null, true)).toBe(true);
    expect(walker.isGrounded).toBe(false);
    for (let i = 0; i < 60; i++) expect(step(FRAME, 0, null, false)).toBe(true);
    expect(walker.isGrounded).toBe(true);
    for (let i = 0; i < 60; i++) step(FRAME, 0, null, false);
    expect(step(FRAME, 0, null, false)).toBe(false);
  });
});
