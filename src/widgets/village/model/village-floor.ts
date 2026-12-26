import { deckAt, toBridge, VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import { heightAt } from '@/widgets/village/model/village-ground';
import { LEDGE_DEPTH, LEDGE_STAIRS, VILLAGE_LEDGES } from '@/widgets/village/model/village-map';
import { findRiver, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

/** 땅에 붙어 걸을 때 그대로 오르내리는 턱의 높이(m)입니다. 이보다 높으면 막히거나 떨어집니다. */
export const STEP_UP = 0.3;

/** 돌계단의 높이입니다. 발이 튀지 않게, 칸마다가 아니라 비탈로 셉니다. 계단 밖이면 없습니다. */
export const stairAt = (
  { base, front, top }: (typeof VILLAGE_LEDGES)[number],
  x: number,
  z: number,
) => {
  const climbed = (front + LEDGE_STAIRS.run - z) / LEDGE_STAIRS.run;
  if (Math.abs(x - LEDGE_STAIRS.x) > LEDGE_STAIRS.halfWidth || climbed < 0 || climbed > 1)
    return null;

  return base + (top - base) * climbed;
};

/**
 * 발이 닿는 높이입니다. 땅과 다리, 단, 계단 가운데 발밑에 있는 가장 높은 것입니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param z 남쪽으로 간 거리입니다.
 * @param reach 이 높이까지만 디딥니다. 다리 밑이나 단 앞에서 위로 끌려 올라가지 않게 합니다.
 */
export const floorAt = (x: number, z: number, reach = Number.POSITIVE_INFINITY) => {
  const floors: number[] = [];
  VILLAGE_BRIDGES.forEach(bridge => {
    const { along, side } = toBridge(bridge, { x, z });
    if (Math.abs(along) <= bridge.halfLength && Math.abs(side) <= bridge.halfWidth)
      floors.push(deckAt(bridge, along));
  });
  VILLAGE_LEDGES.forEach(ledge => {
    const isOn =
      Math.abs(x - ledge.x) <= ledge.halfX && z <= ledge.front && z >= ledge.front - LEDGE_DEPTH;
    if (isOn) floors.push(ledge.top);
    const stair = stairAt(ledge, x, z);
    if (stair !== null) floors.push(stair);
  });

  return Math.max(heightAt(x, z), ...floors.filter(floor => floor <= reach));
};

/**
 * 그 자리에 선 사람이 물에 잠긴 깊이(m)입니다. 물 밖이면 0입니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param z 남쪽으로 간 거리입니다.
 * @param y 발의 높이입니다.
 */
export const waterDepthAt = (x: number, z: number, y: number) => {
  const { distance, level } = findRiver({ x, z });

  return distance < VILLAGE_RIVER.halfWidth ? Math.max(0, level - y) : 0;
};
