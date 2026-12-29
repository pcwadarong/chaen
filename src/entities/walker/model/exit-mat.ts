import type { Spot, Walker } from '@/entities/walker/model/walk';

/** 밟고 앞으로 걸으면 밖으로 나가는 천입니다. 가운데 자리와 반폭, 반깊이(m)입니다. */
export type ExitMat = Spot & { halfX: number; halfZ: number };

/** 앞쪽에서 옆으로 이만큼(라디안) 벗어나도 나가는 걸음으로 봅니다. */
const FORWARD = Math.PI / 3;

/**
 * 천을 밟고 앞쪽으로 걸어 나가는지 봅니다. 서 있거나 옆으로 지나가거나 방 안쪽을 보고 걸으면 나가지 않습니다.
 *
 * @param mat 나가는 천입니다.
 * @param walker 걷는 사람입니다.
 * @param isWalking 이번 프레임에 걷는 조작을 했는지입니다.
 */
export const isSteppingOut = (
  { halfX, x, z }: ExitMat,
  walker: Pick<Walker, 'heading' | 'x' | 'z'>,
  isWalking: boolean,
) =>
  isWalking &&
  walker.z >= z &&
  Math.abs(walker.x - x) <= halfX &&
  Math.cos(walker.heading) >= Math.cos(FORWARD);
