import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_PLAZA } from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';

/** 다리입니다. `turn`은 건너는 방향이고, 0이면 남북, 90이면 동서입니다(°). */
export type Bridge = Spot & { halfLength: number; halfWidth: number; turn: number };

export const VILLAGE_BRIDGES: readonly Bridge[] = [
  { halfLength: 4, halfWidth: 1.25, turn: 0, x: VILLAGE_PLAZA.x, z: -4.5 },
];

/** 다리 가운데가 양 끝보다 솟은 높이(m)입니다. */
const ARCH = 0.55;

/**
 * 그 자리를 다리를 따라 간 거리와 옆으로 벗어난 거리로 바꿉니다.
 *
 * @param bridge 다리입니다.
 * @param spot 땅 위의 자리입니다.
 */
export const toBridge = ({ turn, x, z }: Bridge, spot: Spot) => {
  const angle = (turn * Math.PI) / 180;
  const deltaX = spot.x - x;
  const deltaZ = spot.z - z;

  return {
    along: deltaX * Math.sin(angle) + deltaZ * Math.cos(angle),
    side: deltaX * Math.cos(angle) - deltaZ * Math.sin(angle),
  };
};

/** `toBridge`를 되돌립니다. */
export const fromBridge = (
  { turn, x, z }: Bridge,
  { along, side }: { along: number; side: number },
): Spot => {
  const angle = (turn * Math.PI) / 180;

  return {
    x: x + along * Math.sin(angle) + side * Math.cos(angle),
    z: z + along * Math.cos(angle) - side * Math.sin(angle),
  };
};

/** 다리 바닥의 높이입니다. 양 끝은 땅에 닿고 가운데가 둥글게 솟습니다. */
export const deckAt = (bridge: Bridge, along: number) => {
  const [from, to] = [-1, 1].map(end => {
    const { x, z } = fromBridge(bridge, { along: end * bridge.halfLength, side: 0 });

    return heightAt(x, z);
  });
  const t = along / bridge.halfLength;

  return from + ((to - from) * (t + 1)) / 2 + ARCH * (1 - t * t);
};

/** 난간의 높이(m)입니다. 이보다 높이 뛰면 넘어갑니다. */
const RAIL_HEIGHT = 0.6;

/**
 * 난간에 부딪힌 자리를 고칩니다. 다리 위에서는 안쪽으로, 물속에서는 바깥으로 밀려납니다.
 *
 * @param spot 그 자리에서 고칠 자리입니다.
 * @param radius 몸의 반지름입니다.
 * @param y 발의 높이입니다.
 */
export const keepOffRails = (spot: Spot, radius: number, y: number) =>
  VILLAGE_BRIDGES.forEach(bridge => {
    [-1, 1].forEach(edge => {
      const { along, side } = toBridge(bridge, spot);
      const nearest = Math.min(bridge.halfLength, Math.max(-bridge.halfLength, along));
      const deltaAlong = along - nearest;
      const deltaSide = side - edge * bridge.halfWidth;
      const distance = Math.hypot(deltaAlong, deltaSide);
      if (distance >= radius || y > deckAt(bridge, nearest) + RAIL_HEIGHT) return;

      // 난간 한가운데에 겹치면 다리 안쪽으로 보냅니다.
      const scale = radius / Math.max(distance, 1e-6);
      Object.assign(
        spot,
        fromBridge(bridge, {
          along: nearest + deltaAlong * scale,
          side: edge * bridge.halfWidth + (distance > 1e-6 ? deltaSide * scale : -edge * radius),
        }),
      );
    });
  });
