import {
  createWalker,
  stepWalker,
  type Walker,
  type WalkGround,
  type WalkInput,
} from '@/entities/walker/model/walk';
import { floorAt, waterDepthAt } from '@/widgets/village/model/village-floor';
import { VILLAGE_SPAWN } from '@/widgets/village/model/village-map';
import { pushOut } from '@/widgets/village/model/village-solids';

export const BODY_RADIUS = 0.32;
/** 1초에 키(1.45m)의 3배를 걷고 5.3배를 뜁니다. 캐릭터의 키가 바뀌면 보폭과 함께 맞춥니다. */
export const VILLAGE_PACE = {
  run: { speed: 7.7, stride: 2.86 },
  walk: { speed: 4.4, stride: 2.24 },
} as const;
const VILLAGE_GROUND: WalkGround = { floorAt, pushOut, radius: BODY_RADIUS, waterDepthAt };

/**
 * 마을에 멈춰 선 사람입니다.
 *
 * @param from 서는 자리와 보는 쪽입니다. 없으면 광장에서 갤러리를 봅니다.
 */
export const createVillageWalker = (
  from: Pick<Walker, 'heading' | 'x' | 'z'> = { ...VILLAGE_SPAWN, heading: Math.PI },
) => createWalker(from, floorAt(from.x, from.z));

/** 마을에서 한 프레임을 걷습니다. `walker`를 그 자리에서 고칩니다. */
export const stepInVillage = (walker: Walker, input: WalkInput, elapsed: number) =>
  stepWalker(walker, input, elapsed, VILLAGE_GROUND, VILLAGE_PACE);
