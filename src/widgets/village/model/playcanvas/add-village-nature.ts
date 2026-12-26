import {
  ball,
  box,
  cone,
  post,
  type ShapeBatch,
} from '@/widgets/village/model/playcanvas/shape-batch';
import {
  type Bridge,
  deckAt,
  fromBridge,
  VILLAGE_BRIDGES,
} from '@/widgets/village/model/village-bridges';
import { heightAt } from '@/widgets/village/model/village-ground';
import { VILLAGE_BENCHES, VILLAGE_BOUNDS } from '@/widgets/village/model/village-map';
import { RIVER_LINE, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';

type Add = ShapeBatch['add'];

const PLANK = { depth: 0.36, gap: 0.05 } as const;
const PLANK_COLORS = ['#b98a5f', '#c2946a', '#b08157'];
const RAIL = '#8a6040';
const STONES = ['#b9b6ae', '#a9a9a6', '#c6c1b4'];
const PETALS = ['#f7d76b', '#f4a6b4', '#fdf6ea', '#b9a6e2'];

/** 번호마다 늘 같은, 0과 1 사이의 값입니다. */
const scatter = (index: number, seed: number) => {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;

  return value - Math.floor(value);
};

/** 널을 이어 둥글게 놓은 다리입니다. 널의 높이는 발이 닿는 높이와 같은 식에서 나옵니다. */
const addBridge = (add: Add, bridge: Bridge) => {
  const { halfLength, halfWidth, turn } = bridge;
  const count = Math.round((halfLength * 2) / PLANK.depth);
  const spacing = (halfLength * 2) / count;
  /** 다리 위의 자리를 땅의 자리로 바꿉니다. */
  const at = (along: number, side: number, up: number) => {
    const { x, z } = fromBridge(bridge, { along, side });

    return [x, deckAt(bridge, along) + up, z] as const;
  };
  /** 그 자리에서 다리가 기운 각도(°)입니다. */
  const tiltAt = (along: number) =>
    (-Math.atan2(deckAt(bridge, along + 0.1) - deckAt(bridge, along - 0.1), 0.2) * 180) / Math.PI;

  const plank = box(halfWidth * 2 + 0.3, 0.12, spacing - PLANK.gap);
  // 땅이 옆으로 기울어도 다리 끝이 떠 보이지 않게, 양 끝의 널은 땅속까지 내려갑니다.
  const sill = box(halfWidth * 2 + 0.3, 0.6, spacing + PLANK.gap);
  const beam = box(0.16, 0.2, spacing + 0.04);
  const rail = box(0.1, 0.1, spacing + 0.03);
  for (let index = 0; index < count; index += 1) {
    const along = -halfLength + spacing * (index + 0.5);
    const rotation = [tiltAt(along), turn, 0] as const;
    const isEnd = index === 0 || index === count - 1;
    add(isEnd ? sill : plank, {
      at: at(along, 0, isEnd ? -0.58 : -0.1),
      color: PLANK_COLORS[index % PLANK_COLORS.length],
      turn: rotation,
    });
    [-1, 1].forEach(edge => {
      add(beam, { at: at(along, edge * halfWidth, -0.28), color: RAIL, turn: rotation });
      add(rail, { at: at(along, edge * (halfWidth + 0.08), 0.62), color: RAIL, turn: rotation });
    });
  }

  const posts = 5;
  Array.from({ length: posts }).forEach((_, index) => {
    const along = (index / (posts - 1) - 0.5) * 2 * (halfLength - 0.12);
    [-1, 1].forEach(edge => {
      add(post(0.08, 1, 8), { at: at(along, edge * (halfWidth + 0.08), 0.26), color: RAIL });
      add(ball(0.11, 6), { at: at(along, edge * (halfWidth + 0.08), 0.8), color: '#e9d3a4' });
    });
  });
};

/** 등받이가 있는 긴 의자입니다. */
const addBench = (add: Add, { turn, x, z }: Spot & { turn: number }) => {
  const angle = (turn * Math.PI) / 180;
  const ground = heightAt(x, z);
  const at = (side: number, up: number, front: number) =>
    [
      x + side * Math.cos(angle) + front * Math.sin(angle),
      ground + up,
      z - side * Math.sin(angle) + front * Math.cos(angle),
    ] as const;

  add(box(1.5, 0.08, 0.5), { at: at(0, 0.38, 0), color: '#c2946a', turn: [0, turn, 0] });
  add(box(1.5, 0.34, 0.07), { at: at(0, 0.56, -0.26), color: '#c2946a', turn: [0, turn, 0] });
  [-0.6, 0.6].forEach(side =>
    add(box(0.09, 0.9, 0.5), {
      at: at(side, 0, -0.04),
      color: '#5b5f66',
      scale: [1, 0.43, 1],
      turn: [0, turn, 0],
    }),
  );
};

/** 강가의 돌과 갈대입니다. 다리 밑은 비웁니다. */
const addRiverside = (add: Add) =>
  RIVER_LINE.forEach(({ flow, level, x, z }, index) => {
    const isByBridge = VILLAGE_BRIDGES.some(
      bridge => Math.hypot(bridge.x - x, bridge.z - z) < bridge.halfWidth + 1.6,
    );
    // 걸어서 갈 수 없는 먼 강가는 안개에 묻혀 보이지 않습니다.
    const isFar =
      Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) > VILLAGE_BOUNDS.radius + 6;
    if (isByBridge || isFar) return;

    const edge = scatter(index, 1) > 0.5 ? 1 : -1;
    /** 가운데에서 옆으로 벗어난 자리입니다. */
    const beside = (side: number) => ({ x: x + flow.z * side, z: z - flow.x * side });

    if (scatter(index, 2) > 0.45) {
      const size = 0.2 + scatter(index, 3) * 0.32;
      // 셋 중 하나는 물 가운데에 드러난 바위입니다.
      const spot = beside(
        edge * VILLAGE_RIVER.halfWidth * (index % 3 === 0 ? 0.45 : 1 + scatter(index, 4) * 0.2),
      );
      add(ball(size, 6), {
        at: [spot.x, level + size * 0.1, spot.z],
        color: STONES[index % STONES.length],
        scale: [1.3, 0.75, 1],
        turn: [0, scatter(index, 5) * 180, 0],
      });
    }
    if (scatter(index, 6) > 0.6) {
      const root = beside(-edge * (VILLAGE_RIVER.halfWidth + 0.15));
      for (let blade = 0; blade < 5; blade += 1) {
        const tall = 0.7 + scatter(index * 7 + blade, 7) * 0.6;
        const bladeX = root.x + (scatter(index * 7 + blade, 8) - 0.5) * 0.6;
        const bladeZ = root.z + (scatter(index * 7 + blade, 9) - 0.5) * 0.6;
        const lean = (scatter(index * 7 + blade, 10) - 0.5) * 22;
        add(cone(0.045, 0.01, tall, 4), {
          at: [bladeX, level + tall / 2 - 0.15, bladeZ],
          color: '#7fa35c',
          turn: [lean, 0, lean],
        });
        if (blade % 2 === 0)
          add(post(0.045, 0.22, 6), { at: [bladeX, level + tall - 0.1, bladeZ], color: '#8a5f3f' });
      }
    }
  });

/** 꽃이 모여 핀 자리입니다. 길과 겹치지 않는 풀밭입니다. */
const FLOWER_BEDS: readonly Spot[] = [
  { x: -5.8, z: 6 },
  { x: 5.6, z: 9.6 },
  { x: -10.4, z: 4.8 },
  { x: -17.6, z: 6.6 },
  { x: -3.4, z: 13.4 },
  { x: 15.4, z: 4.4 },
  { x: 24, z: 4.6 },
  { x: -7.6, z: -11 },
  { x: 4.4, z: -14.4 },
  { x: 9.6, z: -11.8 },
  { x: 7, z: 1.6 },
];

const addFlowers = (add: Add) =>
  FLOWER_BEDS.forEach((bed, group) =>
    Array.from({ length: 9 }).forEach((_, index) => {
      const key = group * 31 + index;
      const angle = scatter(key, 1) * Math.PI * 2;
      const away = Math.sqrt(scatter(key, 2)) * 1.05;
      const x = bed.x + Math.cos(angle) * away;
      const z = bed.z + Math.sin(angle) * away;
      const tall = 0.2 + scatter(key, 3) * 0.16;
      const ground = heightAt(x, z);
      add(post(0.018, tall, 4), { at: [x, ground + tall / 2, z], color: '#6f9b57' });
      add(ball(0.085, 4), {
        at: [x, ground + tall, z],
        color: PETALS[(group + (index % 2)) % PETALS.length],
        scale: [1, 0.6, 1],
      });
      add(ball(0.035, 3), { at: [x, ground + tall + 0.045, z], color: '#e8a83e' });
    }),
  );

/**
 * 다리, 긴 의자, 강가의 돌과 갈대, 꽃을 담습니다.
 *
 * @param solid 빛을 받는 덩어리입니다.
 */
export const addVillageNature = ({ add }: ShapeBatch) => {
  VILLAGE_BRIDGES.forEach(bridge => addBridge(add, bridge));
  VILLAGE_BENCHES.forEach(bench => addBench(add, bench));
  addRiverside(add);
  addFlowers(add);
};
