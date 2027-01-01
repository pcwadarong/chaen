import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { STEP_UP } from '@/entities/walker/model/walk';
import { pushOffBox, pushOffCircle } from '@/entities/walker/model/walk-solids';
import { keepOffRails } from '@/widgets/village/model/village-bridges';
import { floorAt, stairAt } from '@/widgets/village/model/village-floor';
import { heightAt } from '@/widgets/village/model/village-ground';
import { type Leaf, LEAF_REACH, placeLeaves } from '@/widgets/village/model/village-leaves';
import {
  CAMP_LOGS,
  CAMPFIRE,
  fromPlace,
  GALLERY_RAILS,
  GUIDE_SIGN,
  LEDGE_DEPTH,
  LEDGE_STAIRS,
  PHOTO_BOOTH,
  PLAZA_FURNITURE,
  toPlace,
  TREE_HEIGHT,
  VILLAGE_BENCHES,
  VILLAGE_BOUNDS,
  VILLAGE_LAMPS,
  VILLAGE_LEDGES,
  VILLAGE_PLACES,
  VILLAGE_SIGNPOST,
  VILLAGE_SPAWN,
  VILLAGE_TREES,
  type VillagePlace,
} from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';
import { RIVER_ROCKS } from '@/widgets/village/model/village-rocks';

/** 걸어서 지나갈 수 없는 것입니다. `top`은 땅에서 잰 높이이고, 카메라를 가리는지 볼 때 씁니다. */
export type Solid = Spot &
  (
    | {
        halfX: number;
        halfZ: number;
        kind: 'box';
        turn: number;
        roof: VillagePlace['roof'];
        top: number;
      }
    | {
        /** 나뭇잎이나 이정표의 판과, 그것이 기둥에서 가장 멀리 나온 거리입니다. 그 밑은 트여 있습니다. */
        crown?: {
          leaves: readonly Pick<Leaf, 'at' | 'halfHeight' | 'radius'>[];
          reach: number;
        };
        kind: 'circle';
        radius: number;
        top: number;
      }
  );

/** 이웃한 두 물체에서 번갈아 밀려나도 한 걸음의 보정 횟수에 한도를 둡니다. */
const MAX_PUSHES = 8;

/** 이정표의 판 세 장이 차지하는 덩어리입니다. 기둥은 가늘어 캐릭터를 가리지 않습니다. */
const SIGN_BOARDS = {
  leaves: [{ at: [0, 1.65, 0], halfHeight: 0.75, radius: 0.65 }],
  reach: 0.65,
} as const;

export const VILLAGE_SOLIDS: readonly Solid[] = [
  ...VILLAGE_PLACES.map(
    ({ height, roof, size, turn, x, z }): Solid => ({
      ...size,
      kind: 'box',
      roof,
      top: height,
      turn,
      x,
      z,
    }),
  ),
  { kind: 'box', turn: 0, ...PHOTO_BOOTH, roof: { ...PHOTO_BOOTH, from: PHOTO_BOOTH.top } },
  { kind: 'box', ...GUIDE_SIGN, roof: { ...GUIDE_SIGN, from: GUIDE_SIGN.top } },
  { kind: 'circle', ...CAMPFIRE, top: 1.2 },
  // 껍질 두께까지 감싸고, 좁은 통로를 걸을 때 원 사이로 몸이 파고들지 않게 촘촘히 둡니다.
  ...CAMP_LOGS.flatMap(({ x, z, turn }) => {
    const angle = (turn * Math.PI) / 180;
    return [-0.575, -0.2875, 0, 0.2875, 0.575].map(
      (offset): Solid => ({
        kind: 'circle',
        radius: SEAT_HEIGHT / 2 + 0.02,
        top: SEAT_HEIGHT,
        x: x + Math.cos(angle) * offset,
        z: z - Math.sin(angle) * offset,
      }),
    );
  }),
  { crown: SIGN_BOARDS, kind: 'circle', radius: 0.2, top: 2.4, ...VILLAGE_SIGNPOST },
  ...PLAZA_FURNITURE.map((item): Solid => ({ kind: 'circle', ...item })),
  ...VILLAGE_LAMPS.map((lamp): Solid => ({ kind: 'circle', radius: 0.1, top: 2.3, ...lamp })),
  ...VILLAGE_BENCHES.map(({ x, z }): Solid => ({ kind: 'circle', radius: 0.7, top: 0.9, x, z })),
  ...VILLAGE_TREES.map(
    ({ scale, x, z }, index): Solid => ({
      crown: { leaves: placeLeaves({ scale }, index), reach: LEAF_REACH * scale },
      kind: 'circle',
      radius: 0.3 * scale,
      top: TREE_HEIGHT * scale,
      x,
      z,
    }),
  ),
  // 작은 조약돌은 밟고 지나갈 수 있습니다.
  ...RIVER_ROCKS.filter(rock => !rock.isPebble).map(
    ({ size, x, z }): Solid => ({ kind: 'circle', radius: size, top: size, x, z }),
  ),
];

/** 발이 닿지 않는 높이의 단과 계단 옆면에서 밀어냅니다. */
const keepOffLedges = (spot: Spot, radius: number, reach: number) =>
  VILLAGE_LEDGES.forEach(ledge => {
    const { front, halfX, top, x } = ledge;
    if (reach < top)
      pushOffBox(
        spot,
        { halfX, halfZ: LEDGE_DEPTH / 2, x, z: front - LEDGE_DEPTH / 2 },
        // 계단을 오르는 중에는 몸이 단에 겹쳐도 발이 곧 닿습니다.
        stairAt(ledge, spot.x, spot.z) === null ? radius : 0,
      );

    const { stairHalfWidth: halfWidth } = ledge;
    const { run, x: stairX } = LEDGE_STAIRS;
    const isBeside = Math.abs(spot.x - stairX) < halfWidth + radius;
    const stair = isBeside ? stairAt(ledge, stairX, spot.z) : null;
    if (stair !== null && reach < stair)
      pushOffBox(spot, { halfX: halfWidth, halfZ: run / 2, x: stairX, z: front + run / 2 }, radius);
  });

/**
 * 막힌 것, 단, 난간, 마을 끝에서 밀려난 자리입니다. 비스듬히 부딪히면 벽을 따라 미끄러집니다.
 *
 * @param spot 가려는 자리입니다.
 * @param radius 몸의 반지름입니다.
 * @param y 발의 높이입니다. 뛰어올라 발이 닿으면 단 위로 갈 수 있습니다.
 * @param obstacle 현재 장면에서만 길을 막는 원형 물체입니다.
 * @returns 서 있을 수 있는 자리입니다.
 */
export const pushOut = (
  { x, z }: Spot,
  radius: number,
  y = floorAt(x, z),
  obstacle?: Spot & { radius: number },
): Spot => {
  // 시작선 뒤로도 길과 나무를 그리되, 걷거나 점프해서 넘어갈 수는 없습니다.
  const spot = { x, z: Math.min(z, VILLAGE_SPAWN.z) };

  // 벤치에서 밀려난 몸이 옆 화분에 다시 겹칠 수 있습니다. 자리가 그대로면 한 번에 끝냅니다.
  for (let pass = 0; pass < MAX_PUSHES; pass += 1) {
    const beforeX = spot.x;
    const beforeZ = spot.z;
    if (obstacle) pushOffCircle(spot, obstacle, radius);
    for (const solid of VILLAGE_SOLIDS) {
      if (solid.kind === 'circle') pushOffCircle(spot, solid, radius);
      else if (!solid.turn) pushOffBox(spot, solid, radius);
      else {
        // 건물 기준에서 가장 가까운 벽으로 민 뒤, 실제로 밀린 경우에만 마을 좌표로 되돌립니다.
        const local = toPlace(solid, spot);
        const { x, z } = local;
        pushOffBox(local, { x: 0, z: 0, halfX: solid.halfX, halfZ: solid.halfZ }, radius);
        if (x !== local.x || z !== local.z) Object.assign(spot, fromPlace(solid, local));
      }
    }
    if (Math.abs(spot.x - beforeX) + Math.abs(spot.z - beforeZ) < 1e-7) break;
  }

  keepOffLedges(spot, radius, y + STEP_UP);
  GALLERY_RAILS.forEach(rail => pushOffBox(spot, rail, radius));
  keepOffRails(spot, radius, y);

  const awayX = spot.x - VILLAGE_BOUNDS.x;
  const awayZ = spot.z - VILLAGE_BOUNDS.z;
  const away = Math.hypot(awayX, awayZ);
  if (away > VILLAGE_BOUNDS.radius) {
    spot.x = VILLAGE_BOUNDS.x + (awayX / away) * VILLAGE_BOUNDS.radius;
    spot.z = VILLAGE_BOUNDS.z + (awayZ / away) * VILLAGE_BOUNDS.radius;
  }

  return spot;
};

/**
 * 그 점이 땅속이나 건물, 나뭇잎, 이정표의 판 속인지 확인합니다. 카메라가 캐릭터를 볼 수 있는지 살필 때 씁니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param y 높이입니다.
 * @param z 남쪽으로 간 거리입니다.
 */
export const isCovered = (x: number, y: number, z: number) => {
  if (y < heightAt(x, z)) return true;

  return VILLAGE_SOLIDS.some(solid => {
    // 땅의 높이를 재는 일이 무거워, 옆으로 벗어난 것부터 거릅니다.
    if (solid.kind === 'box') {
      const local = toPlace(solid, { x, z });
      const awayX = Math.abs(local.x);
      const awayZ = Math.abs(local.z);
      const { roof, top } = solid;
      if (awayX >= roof.halfX || awayZ >= roof.halfZ) return false;
      const above = y - heightAt(solid.x, solid.z);
      const { halfX, halfZ } = above > roof.from ? roof : solid;

      return above <= top && awayX < halfX && awayZ < halfZ;
    }

    const { crown } = solid;
    if (!crown || Math.hypot(x - solid.x, z - solid.z) > crown.reach) return false;
    const above = y - heightAt(solid.x, solid.z);

    return crown.leaves.some(
      ({ at, halfHeight, radius }) =>
        Math.hypot(
          (x - solid.x - at[0]) / radius,
          (above - at[1]) / halfHeight,
          (z - solid.z - at[2]) / radius,
        ) < 1,
    );
  });
};
