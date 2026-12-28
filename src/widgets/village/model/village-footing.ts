import { STEP_UP } from '@/entities/walker/model/walk';
import { deckAt, toBridge, VILLAGE_BRIDGES } from '@/widgets/village/model/village-bridges';
import { stairAt, waterDepthAt } from '@/widgets/village/model/village-floor';
import { LEDGE_DEPTH, VILLAGE_LEDGES, VILLAGE_PLAZA } from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';

/** 발밑의 종류입니다. 발소리를 고르는 데 씁니다. */
export type Footing = 'grass' | 'stone' | 'water' | 'wood';

/** 이보다 얕으면 물가의 젖은 땅으로 봅니다(m). */
const WET_DEPTH = 0.03;

/**
 * 그 자리에서 딛고 선 바닥의 종류입니다. 흙길은 잔디처럼 봅니다.
 *
 * @param spot 서 있는 자리와 발의 높이입니다. 다리 위와 다리 밑의 물속을 높이로 가릅니다.
 */
export const footingAt = ({ x, y, z }: Spot & { y: number }): Footing => {
  if (waterDepthAt(x, z, y) > WET_DEPTH) return 'water';

  const isOnBridge = VILLAGE_BRIDGES.some(bridge => {
    const { along, side } = toBridge(bridge, { x, z });

    return (
      Math.abs(along) <= bridge.halfLength &&
      Math.abs(side) <= bridge.halfWidth &&
      y > deckAt(bridge, along) - STEP_UP
    );
  });
  if (isOnBridge) return 'wood';

  const isOnLedge = VILLAGE_LEDGES.some(
    ledge =>
      stairAt(ledge, x, z) !== null ||
      (Math.abs(x - ledge.x) <= ledge.halfX &&
        z <= ledge.front &&
        (z >= ledge.front - LEDGE_DEPTH ||
          (ledge.landing &&
            Math.abs(x - ledge.x) <= ledge.landing.halfWidth &&
            z >= ledge.front - ledge.landing.depth)) &&
        y > ledge.top - STEP_UP),
  );
  const isOnPlaza = Math.hypot(x - VILLAGE_PLAZA.x, z - VILLAGE_PLAZA.z) <= VILLAGE_PLAZA.radius;

  return isOnLedge || isOnPlaza ? 'stone' : 'grass';
};
