import { keepDry } from '@/widgets/village/model/village-bridges';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  TREE_HEIGHT,
  VILLAGE_BENCHES,
  VILLAGE_BOUNDS,
  VILLAGE_LAMPS,
  VILLAGE_PLACES,
  VILLAGE_SIGNPOST,
  VILLAGE_TREES,
  type VillagePlace,
} from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';

/** 걸어서 지나갈 수 없는 것입니다. `top`은 땅에서 잰 높이이고, 카메라를 가리는지 볼 때 씁니다. */
export type Solid = Spot &
  (
    | { halfX: number; halfZ: number; kind: 'box'; roof: VillagePlace['roof']; top: number }
    | { cover: number; kind: 'circle'; radius: number; top: number }
  );

export const VILLAGE_SOLIDS: readonly Solid[] = [
  ...VILLAGE_PLACES.map(
    ({ height, roof, size, x, z }): Solid => ({ ...size, kind: 'box', roof, top: height, x, z }),
  ),
  { cover: 0, kind: 'circle', radius: 0.2, top: 2.4, ...VILLAGE_SIGNPOST },
  ...VILLAGE_LAMPS.map(
    (lamp): Solid => ({ cover: 0, kind: 'circle', radius: 0.1, top: 2.3, ...lamp }),
  ),
  ...VILLAGE_BENCHES.map(
    ({ x, z }): Solid => ({ cover: 0, kind: 'circle', radius: 0.7, top: 0.9, x, z }),
  ),
  ...VILLAGE_TREES.map(
    ({ scale, x, z }): Solid => ({
      cover: 1.1 * scale,
      kind: 'circle',
      radius: 0.3 * scale,
      top: TREE_HEIGHT * scale,
      x,
      z,
    }),
  ),
];

/**
 * 막힌 것, 강, 마을 끝에서 밀려난 자리입니다. 비스듬히 부딪히면 벽을 따라 미끄러집니다.
 *
 * @param spot 가려는 자리입니다.
 * @param radius 몸의 반지름입니다.
 * @returns 서 있을 수 있는 자리입니다.
 */
export const pushOut = ({ x, z }: Spot, radius: number): Spot => {
  const spot = { x, z };

  VILLAGE_SOLIDS.forEach(solid => {
    const deltaX = spot.x - solid.x;
    const deltaZ = spot.z - solid.z;

    if (solid.kind === 'circle') {
      const reach = solid.radius + radius;
      const distance = Math.hypot(deltaX, deltaZ);
      if (distance >= reach) return;
      const scale = reach / Math.max(distance, 1e-6);
      spot.x = solid.x + (distance > 0 ? deltaX * scale : reach);
      spot.z = solid.z + deltaZ * scale;
      return;
    }

    const overlapX = solid.halfX + radius - Math.abs(deltaX);
    const overlapZ = solid.halfZ + radius - Math.abs(deltaZ);
    if (overlapX <= 0 || overlapZ <= 0) return;
    if (overlapX < overlapZ) spot.x += overlapX * (Math.sign(deltaX) || 1);
    else spot.z += overlapZ * (Math.sign(deltaZ) || 1);
  });

  keepDry(spot, radius);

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
 * 그 점이 땅속이나 건물, 나뭇잎 속인지 확인합니다. 카메라를 그 앞으로 당길 때 씁니다.
 *
 * @param x 동쪽으로 간 거리입니다.
 * @param y 높이입니다.
 * @param z 남쪽으로 간 거리입니다.
 * @param margin 이만큼 가까워도 가린 것으로 봅니다.
 */
export const isCovered = (x: number, y: number, z: number, margin: number) => {
  if (y < heightAt(x, z) + margin) return true;

  return VILLAGE_SOLIDS.some(solid => {
    const above = y - heightAt(solid.x, solid.z);
    if (above > solid.top + margin) return false;
    const awayX = Math.abs(x - solid.x);
    const awayZ = Math.abs(z - solid.z);
    if (solid.kind === 'circle')
      return solid.cover > 0 && Math.hypot(awayX, awayZ) < solid.cover + margin;
    const { halfX, halfZ } = above > solid.roof.from - margin ? solid.roof : solid;

    return awayX < halfX + margin && awayZ < halfZ + margin;
  });
};
