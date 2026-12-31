import { type Doorway, keepOnFloor } from '@/entities/walker/model/doorway';
import { DESK_HEIGHT, SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { DEFAULT_WALK, type Spot, type WalkGround } from '@/entities/walker/model/walk';

export type Station = 'scope' | 'desk' | 'notes';
export const LAB_PACE = {
  walk: DEFAULT_WALK,
  jog: { speed: 2.6, stride: 1.52 },
  run: { speed: 4.7, stride: 2.3 },
};
export const DESK = { x: 1.35, y: DESK_HEIGHT, z: -2.42, scale: 0.3 };
/** 상판 앞 모서리를 기준으로 본체·디스켓·노트와 이들을 바라보는 카메라를 함께 축소합니다. */
const deviceScale = 0.2;
export const DESKTOP = {
  ...DESK,
  z: DESK.z + 3.3 * (DESK.scale - deviceScale),
  scale: deviceScale,
};
/** x, z와 반지름은 책상 모델 좌표이며 좌판 높이는 방 바닥을 기준으로 합니다. */
export const STOOL = { x: 0.32, z: 4.15, radius: 0.76, height: SEAT_HEIGHT };
/** 마을로 나가는 문간입니다. 러그의 앞쪽 끝을 조금 지나 시작합니다. */
export const LAB_DOORWAY: Doorway = { from: 3.5, halfX: 0.65, to: 4.5, x: 0 };
const PLATFORM_X = -3.12;
/** 단 높이와 앞코를 렌더링과 걸음 판정에서 공유합니다. */
export const LAB_STAIRS = {
  count: 5,
  rise: 0.18,
  run: 0.318,
  front: 0.3,
  lip: 0.04,
  width: 1.06,
  curve: 0.18,
} as const;
const PLATFORM_FRONT = LAB_STAIRS.front;
const RAIL_X = 1.03;
const WALKER_RADIUS = 0.24;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 계단의 둥근 앞코를 따라 올라갑니다. 첫 단 옆으로 지나갈 때는 높이 차를 서서히 없앱니다. */
const floorAt = (x: number, z: number) => {
  const { count, rise, run, lip, width, curve } = LAB_STAIRS;
  const side = Math.abs(x - PLATFORM_X);
  if (side >= width) return 0;
  const nose = PLATFORM_FRONT + lip - curve * (side / width) ** 2;
  const across = clamp((width - side) / (width - (RAIL_X - WALKER_RADIUS)), 0, 1);
  return rise * clamp((nose - z) / run + 0.75, 0, count) * across;
};

/** 책상 뒤로 넘어가거나 난간을 통과하지 않게, 가장 가까운 모서리 쪽으로 밀어냅니다. */
const pushOut: WalkGround['pushOut'] = ({ x, z }, r, y) => {
  ({ x, z } = keepOnFloor(LAB_DOORWAY, { x, z: Math.max(z, -1.95) }, r));
  const wall = Math.sqrt((5.58 - r) ** 2 - z * z);
  x = clamp(x, -wall, wall);
  if (z < 0) x = Math.min(x, 4.8 - r);
  const front = DESK.z + 3.3 * DESK.scale + r;
  const left = DESK.x - 5 * DESK.scale - r;
  const right = DESK.x + 5 * DESK.scale + r;
  if (z < front && x > left && x < right) {
    const side = x < DESK.x ? left : right;
    if (Math.abs(x - side) < front - z) x = side;
    else z = front;
  }
  // 책상과 의자 사이에는 들어갈 틈이 없으므로 좌판의 앞쪽 반원만 검사합니다.
  const seatX = x - (DESK.x + DESK.scale * STOOL.x);
  const reach = r + DESK.scale * STOOL.radius;
  if (Math.abs(seatX) < reach)
    z = Math.max(z, DESK.z + DESK.scale * STOOL.z + Math.sqrt(reach * reach - seatX * seatX));
  const dx = x - PLATFORM_X;
  const aisle = RAIL_X - r;
  // 첫 단을 밟기 전에도 발이 들립니다. 모서리에서 옆으로 끌어당기지 않도록 더 가까운 면으로 밉니다.
  if (
    y > 0.01 &&
    z < PLATFORM_FRONT &&
    Math.abs(dx) < RAIL_X &&
    Math.abs(dx) - aisle <= PLATFORM_FRONT - z
  )
    x = PLATFORM_X + clamp(dx, -aisle, aisle);
  else if (Math.abs(dx) > aisle && x < left) {
    const clearance = 1.65 + r;
    if (Math.abs(dx) < clearance) z = Math.max(z, -2.55 + Math.sqrt(clearance ** 2 - dx ** 2));
    if (z < PLATFORM_FRONT && Math.abs(dx) < RAIL_X + r) {
      if (PLATFORM_FRONT - z < RAIL_X + r - Math.abs(dx)) z = PLATFORM_FRONT;
      else x = PLATFORM_X + Math.sign(dx) * (RAIL_X + r);
    }
  }
  const plant = Math.hypot(x + 5.05, z - 0.65);
  if (plant < 0.38 + r) x = -5.05 + Math.sqrt((0.38 + r) ** 2 - (z - 0.65) ** 2);
  return { x, z };
};
export const LAB_GROUND: WalkGround = { floorAt, pushOut, radius: WALKER_RADIUS };

/** 책상 오른쪽은 기록 노트 앞입니다. 계단 위에서는 접안렌즈를 먼저 고릅니다. */
export const nearbyStation = ({ x, z }: Spot): Station | null => {
  if (z < 0.55 && Math.abs(x - PLATFORM_X) < 1.05) return 'scope';
  if (z > 0.18 || Math.abs(x - DESK.x) > 5 * DESK.scale + 0.4) return null;
  return x > DESKTOP.x + 2.32 * DESKTOP.scale ? 'notes' : 'desk';
};
