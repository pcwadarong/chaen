/* @vitest-environment node */

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createWalker, DEFAULT_WALK, STEP_UP, stepWalker } from '@/entities/walker/model/walk';
import type { LobbyDoorAccess } from '@/widgets/gallery-room/model/lobby';
import {
  createLobbyGround,
  findLobbyNearby,
  LOBBY_PACE,
  resolveLobbyEntry,
} from '@/widgets/gallery-room/model/lobby-walk';
import { ROOM_PACE } from '@/widgets/gallery-room/model/room-walk';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

const FRAME = 1 / 60;
const GRID = 0.05;
const UPSTAIRS = 2.55;
const { bounds, doors, walk } = LOBBY_SPEC;
const HALLS = doors.map(({ hallId }) => hallId);

const createGround = (access: LobbyDoorAccess) => createLobbyGround(LOBBY_SPEC, () => access);

/** 들어온 자리에서 걸어갈 수 있는 자리를 모두 찾습니다. */
const findReachable = (access: LobbyDoorAccess) => {
  const ground = createGround(access);
  const toKey = (x: number, z: number) => `${Math.round(x / GRID)},${Math.round(z / GRID)}`;
  const spots = [{ x: walk.spawn.x as number, z: walk.spawn.z as number }];
  const seen = new Set([toKey(spots[0].x, spots[0].z)]);
  let highestStep = 0;
  for (let index = 0; index < spots.length; index += 1)
    for (const [stepX, stepZ] of [
      [GRID, 0],
      [-GRID, 0],
      [0, GRID],
      [0, -GRID],
    ]) {
      const spot = spots[index];
      const next = { x: spot.x + stepX, z: spot.z + stepZ };
      const kept = ground.pushOut(next, ground.radius, 0);
      if (Math.hypot(kept.x - next.x, kept.z - next.z) > 1e-6) continue;
      highestStep = Math.max(
        highestStep,
        Math.abs(ground.floorAt(next.x, next.z) - ground.floorAt(spot.x, spot.z)),
      );
      if (seen.has(toKey(next.x, next.z))) continue;
      seen.add(toKey(next.x, next.z));
      spots.push(next);
    }

  return { highestStep, spots };
};

describe('로비에서 걷기', () => {
  it('마을에서 로비로 들어오면 평지 속도와 보폭이 유지되고, 전시실에서도 걸음의 박자가 같아야 한다', () => {
    expect(LOBBY_PACE.walk).toEqual(DEFAULT_WALK);
    expect(LOBBY_PACE.walk.speed / LOBBY_PACE.walk.stride).toBeCloseTo(
      ROOM_PACE.walk.speed / ROOM_PACE.walk.stride,
    );
  });

  it('고양이 석상에 비스듬히 다가가면 원형 받침대 둘레에서 멈추고 바깥은 지날 수 있어야 한다', () => {
    const ground = createGround('open');
    const center = { x: 3, z: -0.45 };
    const near = ground.pushOut({ x: center.x + 0.3, z: center.z + 0.3 }, ground.radius, 0);

    expect(Math.hypot(near.x - center.x, near.z - center.z)).toBeCloseTo(0.3 + ground.radius, 3);
    const clear = { x: center.x + 0.4, z: center.z + 0.4 };
    const kept = ground.pushOut(clear, ground.radius, 0);
    expect(kept.x).toBeCloseTo(clear.x, 3);
    expect(kept.z).toBeCloseTo(clear.z, 3);
  });

  it('입구와 관의 문 앞이, 막힌 것에 겹치지 않아야 한다', () => {
    const ground = createGround('open');

    [null, ...HALLS].forEach(from => {
      const { x, z } = resolveLobbyEntry(LOBBY_SPEC, from);
      const kept = ground.pushOut({ x, z }, ground.radius, 0);
      expect(kept.x).toBeCloseTo(x);
      expect(kept.z).toBeCloseTo(z);
    });
  });

  it.each(['open', 'closed'] as const)(
    '문이 모두 %s여도, 모든 문과 매표소와 출구에 걸어가 쓸 수 있어야 한다',
    access => {
      const { spots } = findReachable(access);
      const found = new Set(spots.map(spot => findLobbyNearby(LOBBY_SPEC, spot, null)));

      expect([...HALLS, 'booth'].filter(id => !found.has(id as GalleryHallId))).toEqual([]);
      expect(
        spots.some(spot => isSteppingOut(LOBBY_SPEC.walk.doorway, { ...spot, heading: 0 }, true)),
      ).toBe(true);
    },
  );

  it('걸어서 가는 곳에는, 난간을 넘거나 떨어지는 높이 차이가 없어야 한다', () => {
    const { highestStep, spots } = findReachable('open');

    expect(highestStep).toBeLessThan(STEP_UP);
    // 난간 앞뒤로 한 층만큼 다른 자리가 붙어 있어, 두 층에 모두 가 봤는지 함께 봅니다.
    expect(spots.some(({ x, z }) => z < -1.3 && Math.abs(x) > 4)).toBe(true);
    expect(spots.some(({ x, z }) => z > -0.6 && z < 1 && Math.abs(x) > 2.5)).toBe(true);
  });

  it('비스듬히 놓인 매표소의 계산대 안으로 들어가지 않아야 한다', () => {
    const { spots } = findReachable('open');
    // 계산대의 앞면은 (-4.3, 3.6)에서 (0.819, 0.574) 쪽으로 0.7m 나와 있고, 몸의 반지름은 0.24m입니다.
    const inside = spots.filter(({ x, z }) => {
      const out = (x + 4.3) * 0.819 + (z - 3.6) * 0.574;
      const along = (x + 4.3) * 0.574 - (z - 3.6) * 0.819;

      return out < 0.9 && out > -1 && along > -1.7 && along < 1.2;
    });

    expect(inside).toEqual([]);
  });

  it.each([
    ['걸어서', false],
    ['뛰어서', true],
  ])('%s 계단을 오르면, 끊기지 않고 2층까지 올라가야 한다', (_, isRunning) => {
    const ground = createGround('open');
    const walker = createWalker({ ...walk.spawn, heading: Math.PI }, 0);
    let highestRise = 0;
    const distance = walk.spawn.z - walk.stairs.top + 0.5;
    const duration = distance / LOBBY_PACE.walk.speed;
    for (let frame = 0; frame < duration / FRAME; frame += 1) {
      const before = walker.y;
      stepWalker(
        walker,
        { isRunning, jump: false, move: { x: 0, z: -1 } },
        FRAME,
        ground,
        LOBBY_PACE,
      );
      expect(walker.isGrounded).toBe(true);
      expect(walker.y).toBeGreaterThanOrEqual(before - 1e-9);
      highestRise = Math.max(highestRise, walker.y - before);
    }

    expect(walker.y).toBeCloseTo(UPSTAIRS);
    // 한 단은 16cm입니다. 한 프레임에 한 단을 다 오르면 화면이 덜컹거립니다.
    expect(highestRise).toBeLessThan(0.08);
  });

  it('계단의 어느 자리에서도, 발이 디딤판 아래로 묻히지 않아야 한다', () => {
    const { floorAt } = createGround('open');
    const { foot, rise, run, top } = walk.stairs;
    for (let z = foot - 0.001; z > top; z -= 0.01) {
      const tread = (Math.floor((foot - z) / run) + 1) * rise;
      expect(floorAt(0, z)).toBeGreaterThanOrEqual(Math.min(tread, UPSTAIRS) - 1e-9);
    }
  });

  it('관리자가 닫은 문은, 줄 안으로 들어갈 수 없어야 한다', () => {
    const spot = { x: doors[0].label[0], z: bounds.back + 0.4 };
    const push = (access: LobbyDoorAccess) => createGround(access).pushOut(spot, 0.24, UPSTAIRS);

    expect(push('locked').z).toBeCloseTo(spot.z);
    expect(push('closed').z).toBeGreaterThan(bounds.back + 0.7);
  });
});

describe('findLobbyNearby', () => {
  it('안내가 뜬 문에서 조금 벗어나면 그대로 두고, 더 멀어지면 놓아야 한다', () => {
    const { hallId, label } = doors[1];
    const at = (x: number, current: GalleryHallId | null) =>
      findLobbyNearby(LOBBY_SPEC, { x: label[0] + x, z: -2.2 }, current);

    expect(at(0, null)).toBe(hallId);
    expect(at(1.3, null)).toBeNull();
    expect(at(1.3, hallId)).toBe(hallId);
    expect(at(1.45, hallId)).toBeNull();
  });

  it('입구에 막 들어왔을 때는, 아무 안내도 뜨지 않아야 한다', () => {
    expect(findLobbyNearby(LOBBY_SPEC, walk.spawn, null)).toBeNull();
  });
});

describe('resolveLobbyEntry', () => {
  it('관에서 돌아오면 그 관의 문 앞에 서고, 아니면 입구에서 홀 전체를 봐야 한다', () => {
    const back = resolveLobbyEntry(LOBBY_SPEC, 'photo');

    expect(findLobbyNearby(LOBBY_SPEC, back, null)).toBe('photo');
    expect(back.isFollowed).toBe(true);
    expect(resolveLobbyEntry(LOBBY_SPEC, null)).toMatchObject({ ...walk.spawn, isFollowed: false });
    // 문이 없는 관의 이름이 주소에 있어도 입구에 섭니다.
    expect(resolveLobbyEntry(LOBBY_SPEC, 'portfolio')).toMatchObject(walk.spawn);
  });
});

it('2층에서 내려갈 때 무릎이 내리막에 맞춰 굽고 매 단마다 속도가 튀지 않아야 한다', () => {
  const ground = createGround('open');
  const walker = createWalker({ x: 0, z: walk.stairs.top, heading: 0 }, UPSTAIRS);
  let steepest = 0;
  for (let i = 0; i < 400 && walker.z < walk.stairs.foot + 0.5; i++) {
    const before = walker.y;
    stepWalker(
      walker,
      { isRunning: false, jump: false, move: { x: 0, z: 1 } },
      FRAME,
      ground,
      LOBBY_PACE,
    );
    expect(walker.isGrounded).toBe(true);
    expect(before - walker.y).toBeLessThan(0.015);
    steepest = Math.min(steepest, walker.incline);
  }
  expect(steepest).toBeLessThan(-0.45);
  expect(walker.y).toBe(0);
});
