import type { Spot, Walker } from '@/entities/walker/model/walk';

/**
 * 방 앞쪽에 네모나게 튀어나온 문간입니다. 걸어 들어가면 밖으로 나갑니다.
 * `from`(z)에서 방의 바닥이 끝나고 문간만 `to`까지 이어집니다. `x`는 가운데, `halfX`는 반폭(m)입니다.
 */
export type Doorway = { from: number; halfX: number; to: number; x: number };

/** 문간 안으로 이만큼(m) 들어서면 나갑니다. 몸이 문턱을 다 넘은 자리입니다. */
const LEAVE_DEPTH = 0.4;
/** 문간의 끝에서 이만큼(m) 앞까지만 걸을 수 있습니다. 화면이 바뀌는 동안 바닥 밖에 서지 않습니다. */
const END_GAP = 0.4;
/** 앞쪽에서 옆으로 이만큼(라디안) 벗어나도 나가는 걸음으로 봅니다. */
const FORWARD = Math.PI / 3;

/**
 * 문간으로 걸어 나가는지 봅니다. 서 있거나 옆으로 지나가거나 방 안쪽을 보고 걸으면 나가지 않습니다.
 *
 * @param doorway 나가는 문간입니다.
 * @param walker 걷는 사람입니다.
 * @param isWalking 이번 프레임에 걷는 조작을 했는지입니다.
 */
export const isSteppingOut = (
  { from, halfX, x }: Doorway,
  walker: Pick<Walker, 'heading' | 'x' | 'z'>,
  isWalking: boolean,
) =>
  isWalking &&
  walker.z >= from + LEAVE_DEPTH &&
  Math.abs(walker.x - x) <= halfX &&
  Math.cos(walker.heading) >= Math.cos(FORWARD);

/**
 * 방의 앞쪽 끝과 문간 밖으로 나가지 않게 밀어냅니다. 문간 옆에서는 방과 문간 중 가까운 쪽으로 밉니다.
 *
 * @param doorway 나가는 문간입니다.
 * @param spot 가려는 자리입니다.
 * @param radius 몸의 반지름입니다.
 * @returns 방이나 문간 안의 자리입니다.
 */
export const keepOnFloor = ({ from, halfX, to, x }: Doorway, spot: Spot, radius: number): Spot => {
  const z = Math.min(to - END_GAP, spot.z);
  const beyond = z - (from - radius);
  const outside = Math.abs(spot.x - x) - (halfX - radius);
  if (beyond <= 0 || outside <= 0) return { x: spot.x, z };

  return beyond <= outside
    ? { x: spot.x, z: z - beyond }
    : { x: spot.x - Math.sign(spot.x - x) * outside, z };
};
