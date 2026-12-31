import { keepOnFloor } from '@/entities/walker/model/doorway';
import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import {
  DEFAULT_WALK,
  speedOf,
  type Spot,
  stepWalker,
  toGround,
  type Walker,
  type WalkGround,
  type WalkPace,
} from '@/entities/walker/model/walk';
import type { StickMove } from '@/entities/walker/model/walk-input';
import { pushOffBox, pushOffCircle } from '@/entities/walker/model/walk-solids';
import type {
  RoomSlot,
  RoomSolid,
  RoomSpec,
  RoomWalk,
} from '@/widgets/gallery-room/model/room-spec';

/** 가까이 있어 바로 볼 수 있는 것입니다. 숫자는 작품의 번호입니다. */
export type NearbySubject = number | 'figure' | null;

/** 마을의 캐릭터를 이 배율로 세웁니다. 그대로면 키가 1.45m라 앞에 서기만 해도 가구와 그림을 가립니다. */
export const ROOM_FIGURE_SCALE = 0.8;
/** 마을과 같은 박자로 걷도록 캐릭터가 작아진 만큼 속도와 보폭을 함께 줄입니다. */
export const ROOM_PACE: WalkPace = {
  run: { speed: 3.6, stride: 2 },
  walk: {
    speed: DEFAULT_WALK.speed * ROOM_FIGURE_SCALE,
    stride: DEFAULT_WALK.stride * ROOM_FIGURE_SCALE,
  },
  jog: { speed: 2.1, stride: 1.22 },
};
/** 멈춘 뒤 팔다리와 착지 눌림이 가라앉을 때까지 더 그리는 시간(초)입니다. */
const REST_AFTER = 0.7;

/**
 * 로비와 전시실에서 걷거나 뛰는 동안과 그 여운만 갱신합니다.
 * 처음에는 이미 서 있으므로 별도의 정지 동작이 없습니다. 카메라만 움직여도 충돌을 다시 풀지 않습니다.
 * @returns 방향 입력이 없으면 stick에 null을 받고, 이번 자세를 그려야 하면 true를 돌려주는 함수입니다.
 */
export const createRoomWalkStep = (walker: Walker, ground: WalkGround, pace = ROOM_PACE) => {
  let rested = REST_AFTER;
  return (
    delta: number,
    yaw: number,
    stick: (StickMove & { isRunning: boolean }) | null,
    jump: boolean,
  ) => {
    if (!stick && !jump && rested >= REST_AFTER) return false;
    const move = stick ? toGround(yaw, stick) : { x: 0, z: 0 };
    stepWalker(walker, { isRunning: stick?.isRunning ?? false, jump, move }, delta, ground, pace);
    rested = stick || !walker.isGrounded || speedOf(walker) > 0.05 ? 0 : rested + delta;
    return true;
  };
};

/** 공통 스툴 모델은 바닥부터 방석 윗면까지가 1이라 목표 좌판 높이를 그대로 배율로 씁니다. */
export const ROOM_POUF_SCALE = SEAT_HEIGHT * ROOM_FIGURE_SCALE;
/** 가구 사이가 좁아 마을보다 몸을 가늘게 잡습니다. */
const BODY_RADIUS = 0.24;
/** 나란히 놓인 가구는 서로에게 밀어내므로, 더 밀리지 않을 때까지 이 횟수 안에서 되풀이합니다. */
const MAX_PUSHES = 12;
/** 이보다 적게 밀리면(m) 다 밀려난 것으로 봅니다. */
const SETTLED = 1e-4;
/** 그림에서 이만큼 떨어져 섭니다. */
const VIEWING_DISTANCE = 0.95;
/** 그림에서 설 자리까지 이은 길에서 이만큼 안에 있으면 그 그림을 볼 수 있습니다. */
const REACH = 0.75;
const FIGURE_REACH = 1.15;
/** 위아래로 여러 줄이 걸린 벽에서는 이 높이에 가까운 그림을 먼저 고릅니다. */
const EYE_HEIGHT = 1.45;
const HEIGHT_WEIGHT = 0.3;
/** 등진 그림은 이만큼 멀리 있는 것으로 셉니다. */
const FACING_WEIGHT = 0.35;
/** 두 그림 사이에서 안내가 깜빡이지 않게, 고른 것을 조금 더 가깝게 셉니다. */
const STICKINESS = 0.1;

type WalkableRoom = Pick<RoomSpec, 'bounds'> & {
  walk: Pick<RoomWalk, 'doorway' | 'solids'>;
};

/** 막힌 것 하나에서 밀어냅니다. 비스듬히 놓인 상자는 상자가 반듯해지게 돌려서 밀고, 다시 되돌립니다. */
const pushOff = (spot: Spot, solid: RoomSolid) => {
  if ('radius' in solid) return pushOffCircle(spot, solid, BODY_RADIUS);
  if (!solid.rotationY) return pushOffBox(spot, solid, BODY_RADIUS);

  const [cos, sin] = [Math.cos(solid.rotationY), Math.sin(solid.rotationY)];
  const [awayX, awayZ] = [spot.x - solid.x, spot.z - solid.z];
  const local = { x: awayX * cos - awayZ * sin, z: awayX * sin + awayZ * cos };
  pushOffBox(local, { halfX: solid.halfX, halfZ: solid.halfZ, x: 0, z: 0 }, BODY_RADIUS);
  spot.x = solid.x + local.x * cos + local.z * sin;
  spot.z = solid.z - local.x * sin + local.z * cos;
};

/**
 * 가구와 벽에서 밀려난 자리입니다. 안쪽 방에는 카메라가 닿지 않아 뒷벽에서 멈춥니다.
 *
 * @param room 벽과 가구의 자리입니다.
 * @param spot 가려는 자리입니다.
 * @returns 서 있을 수 있는 자리입니다.
 */
export const keepInRoom = ({ bounds, walk }: WalkableRoom, { x, z }: Spot): Spot => {
  const spot = { x, z };
  const stayInside = () => {
    spot.x = Math.min(bounds.right - BODY_RADIUS, Math.max(bounds.left + BODY_RADIUS, spot.x));
    spot.z = Math.max(bounds.back + BODY_RADIUS, spot.z);
    Object.assign(spot, keepOnFloor(walk.doorway, spot, BODY_RADIUS));
  };

  stayInside();
  for (let push = 0; push < MAX_PUSHES; push += 1) {
    const before = { ...spot };
    walk.solids.forEach(solid => pushOff(spot, solid));
    stayInside();
    if (Math.hypot(spot.x - before.x, spot.z - before.z) < SETTLED) break;
  }

  return spot;
};

/** 방의 바닥입니다. 평평하고 물이 없습니다. */
export const createRoomGround = (room: WalkableRoom): WalkGround => ({
  floorAt: () => 0,
  pushOut: spot => keepInRoom(room, spot),
  radius: BODY_RADIUS,
});

/**
 * 그림을 보려고 서는 자리입니다. 가구에 막히면 그 앞이고, 안쪽 방의 그림은 아치 앞입니다.
 *
 * @param room 벽과 가구의 자리입니다.
 * @param slot 그림의 자리입니다.
 */
export const resolveViewingSpot = (
  room: WalkableRoom,
  { position: [x, , z], rotationY }: Pick<RoomSlot, 'position' | 'rotationY'>,
) =>
  keepInRoom(room, {
    x: x + Math.sin(rotationY) * VIEWING_DISTANCE,
    z: z + Math.cos(rotationY) * VIEWING_DISTANCE,
  });

/** 두 자리를 이은 길까지의 거리입니다. */
const distanceToPath = ({ x, z }: Spot, from: Spot, to: Spot) => {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const length = alongX * alongX + alongZ * alongZ || 1;
  const passed = Math.min(1, Math.max(0, ((x - from.x) * alongX + (z - from.z) * alongZ) / length));

  return Math.hypot(x - from.x - alongX * passed, z - from.z - alongZ * passed);
};

/**
 * 서 있는 자리에서 볼 것을 찾는 함수를 만듭니다. 그림마다 설 자리는 한 번만 구합니다.
 *
 * @param spec 방입니다.
 * @param slots 볼 수 있는 그림의 자리입니다. 빈 액자는 빼고 넘깁니다.
 * @returns 걷는 사람과 지금 고른 것을 받아, 가장 가까운 것을 돌려주는 함수입니다.
 */
export const createNearbyFinder = (
  spec: Pick<RoomSpec, 'bounds' | 'figure' | 'walk'>,
  slots: readonly RoomSlot[],
) => {
  // 벽에 바짝 붙어 서도 볼 수 있게, 설 자리 하나가 아니라 그림 밑에서 거기까지의 길을 봅니다.
  const paths = slots.map(slot => {
    const [x, , z] = slot.position;

    return { from: keepInRoom(spec, { x, z }), to: resolveViewingSpot(spec, slot) };
  });

  return (
    { heading, x, z }: Pick<Walker, 'heading' | 'x' | 'z'>,
    current: NearbySubject,
    hasDecor: boolean,
  ): NearbySubject => {
    let nearest: NearbySubject = null;
    let least = Number.POSITIVE_INFINITY;
    /** 등지거나 고르지 않은 것을 멀리 셉니다. */
    const consider = (subject: NearbySubject, distance: number, toX: number, toZ: number) => {
      const length = Math.hypot(toX - x, toZ - z) || 1;
      const facing = ((toX - x) * Math.sin(heading) + (toZ - z) * Math.cos(heading)) / length;
      const cost = distance + (1 - facing) * FACING_WEIGHT - (subject === current ? STICKINESS : 0);
      if (cost >= least) return;
      least = cost;
      nearest = subject;
    };

    slots.forEach(({ position, rotationY, surface }, index) => {
      // 장식에 입히는 사진은 장식이 놓인 뒤에 볼 수 있습니다.
      if (surface && !hasDecor) return;
      // 칸막이 반대쪽에 서면 그림의 뒷면이라 볼 수 없습니다.
      const inFront =
        (x - position[0]) * Math.sin(rotationY) + (z - position[2]) * Math.cos(rotationY);
      if (inFront < 0) return;
      const away = distanceToPath({ x, z }, paths[index].from, paths[index].to);
      if (away <= REACH)
        consider(
          index,
          away + Math.abs(position[1] - EYE_HEIGHT) * HEIGHT_WEIGHT,
          position[0],
          position[2],
        );
    });
    if (spec.figure && hasDecor) {
      const [figureX, , figureZ] = spec.figure.position;
      const away = Math.hypot(figureX - x, figureZ - z);
      if (away <= FIGURE_REACH) consider('figure', away, figureX, figureZ);
    }

    return nearest;
  };
};
