import { heightAt } from '@/widgets/village/model/village-ground';
import { findRiver, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

/** 다리입니다. `turn`은 건너는 방향이고, 0이면 남북, 90이면 동서입니다(°). */
export type Bridge = Spot & { halfLength: number; halfWidth: number; turn: number };

export const VILLAGE_BRIDGES: readonly Bridge[] = [
  { halfLength: 4, halfWidth: 1.25, turn: 12, x: -0.2, z: -5.2 },
  { halfLength: 4, halfWidth: 1.1, turn: 90, x: 11.1, z: 6.2 },
];

/** 다리 가운데가 양 끝보다 솟은 높이(m)입니다. */
const ARCH = 0.55;
/** 물에서 이만큼 떨어져 걷습니다. 강가의 비탈로 미끄러져 보이지 않게 합니다. */
const SHORE = 0.35;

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

/**
 * 발이 닿는 높이입니다. 다리 위면 다리 바닥이고, 아니면 땅입니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param z 남쪽으로 간 거리입니다.
 */
export const floorAt = (x: number, z: number) =>
  VILLAGE_BRIDGES.reduce(
    (floor, bridge) => {
      const { along, side } = toBridge(bridge, { x, z });
      const isOn = Math.abs(along) <= bridge.halfLength && Math.abs(side) <= bridge.halfWidth;

      return isOn ? Math.max(floor, deckAt(bridge, along)) : floor;
    },
    heightAt(x, z),
  );

/**
 * 물에 들어간 자리를 고칩니다. 다리 위면 난간 안에 두고, 아니면 가까운 강가로 밀어냅니다.
 *
 * @param spot 그 자리에서 고칠 자리입니다.
 * @param radius 몸의 반지름입니다.
 */
export const keepDry = (spot: Spot, radius: number) => {
  const river = findRiver(spot);
  const reach = VILLAGE_RIVER.halfWidth + SHORE + radius;
  if (river.distance >= reach) return;

  const bridge = VILLAGE_BRIDGES.find(item => {
    const { along, side } = toBridge(item, spot);

    return Math.abs(along) <= item.halfLength && Math.abs(side) <= item.halfWidth;
  });
  if (bridge) {
    const { along, side } = toBridge(bridge, spot);
    const limit = bridge.halfWidth - radius;
    Object.assign(
      spot,
      fromBridge(bridge, { along, side: Math.min(limit, Math.max(-limit, side)) }),
    );

    return;
  }

  // 한가운데면 어느 쪽도 아니라서 북쪽으로 내보냅니다.
  const isMiddle = river.distance < 1e-6;
  const scale = reach / Math.max(river.distance, 1e-6);
  spot.x = river.x + (isMiddle ? 0 : (spot.x - river.x) * scale);
  spot.z = river.z + (isMiddle ? -reach : (spot.z - river.z) * scale);
};
