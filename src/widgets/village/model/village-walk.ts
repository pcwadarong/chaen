import {
  createWalker,
  DEFAULT_WALK,
  stepWalker,
  type Walker,
  type WalkGround,
  type WalkInput,
} from '@/entities/walker/model/walk';
import { floorAt, waterDepthAt } from '@/widgets/village/model/village-floor';
import { WAITING_RABBIT } from '@/widgets/village/model/village-guide';
import { VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';

export const BODY_RADIUS = 0.32;
/** 달리기로 넘어갈 때만 중간 보폭을 사용합니다. */
export const VILLAGE_PACE = {
  run: { speed: 7.7, stride: 3.3 },
  walk: DEFAULT_WALK,
  jog: { speed: 4.4, stride: 2.24 },
} as const;
const VILLAGE_GROUND: WalkGround = { floorAt, pushOut, radius: BODY_RADIUS, waterDepthAt };

const GREETING_GROUND: WalkGround = {
  ...VILLAGE_GROUND,
  pushOut: (spot, radius, y) => pushOut(spot, radius, y, WAITING_RABBIT),
};

/**
 * 마을에 멈춰 선 사람입니다.
 *
 * @param from 서는 자리와 보는 쪽입니다. 없으면 마을 어귀에서 사무실 옆길을 봅니다.
 */
export const createVillageWalker = (
  from: Pick<Walker, 'heading' | 'x' | 'z'> = { ...VILLAGE_SPAWN, heading: Math.PI },
) => createWalker(from, floorAt(from.x, from.z));

/** 마을에서 한 프레임을 걷습니다. `walker`를 그 자리에서 고칩니다. */
export const stepInVillage = (
  walker: Walker,
  input: WalkInput,
  elapsed: number,
  rabbitWaiting = false,
) => {
  // 토끼보다 먼저 그 자리에 섰다면 밀려난 거리가 달리는 속도로 바뀌지 않도록, 빠져나온 뒤부터 막습니다.
  const { x, z, radius } = WAITING_RABBIT;
  const outside =
    rabbitWaiting && Math.hypot(walker.x - x, walker.z - z) >= radius + BODY_RADIUS - 1e-6;
  stepWalker(walker, input, elapsed, outside ? GREETING_GROUND : VILLAGE_GROUND, VILLAGE_PACE);
};
