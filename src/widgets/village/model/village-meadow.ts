import {
  CAMPFIRE,
  LEDGE_STAIRS,
  PHOTO_BOOTH,
  toPlace,
  VILLAGE_LEDGES,
  VILLAGE_PATHS,
  VILLAGE_PLACES,
  VILLAGE_PLAZA,
} from '@/widgets/village/model/village-map';
import { findRiver, type Spot, VILLAGE_RIVER } from '@/widgets/village/model/village-river';
import { scatter } from '@/widgets/village/model/village-rocks';

/** 점에서 선분까지의 거리입니다. */
const distanceTo = (
  { x, z }: Spot,
  [fromX, fromZ]: readonly [number, number],
  [toX, toZ]: readonly [number, number],
) => {
  const [spanX, spanZ] = [toX - fromX, toZ - fromZ];
  const along = ((x - fromX) * spanX + (z - fromZ) * spanZ) / (spanX ** 2 + spanZ ** 2);
  const near = Math.min(1, Math.max(0, along));

  return Math.hypot(x - fromX - spanX * near, z - fromZ - spanZ * near);
};

/** 풀만 있는 자리인지 봅니다. */
export const isMeadow = (spot: Spot) =>
  Math.hypot(spot.x - CAMPFIRE.x, spot.z - CAMPFIRE.z) > 2.6 &&
  Math.hypot(spot.x - PHOTO_BOOTH.x, spot.z - PHOTO_BOOTH.z) > 1.9 &&
  Math.hypot(spot.x - VILLAGE_PLAZA.x, spot.z - VILLAGE_PLAZA.z) > VILLAGE_PLAZA.radius + 0.4 &&
  findRiver(spot).distance > VILLAGE_RIVER.halfWidth + 1.9 &&
  VILLAGE_PATHS.every(({ points, width }) =>
    points.every(
      (point, index) => index === 0 || distanceTo(spot, points[index - 1], point) > width / 2 + 0.5,
    ),
  ) &&
  VILLAGE_LEDGES.every(
    ({ front, halfX, stairHalfWidth, x }) =>
      Math.abs(spot.x - x) > halfX + 0.3 ||
      spot.z > front + (Math.abs(spot.x - x) < stairHalfWidth + 0.5 ? LEDGE_STAIRS.run : 0) + 0.3 ||
      spot.z < front - 1.3,
  ) &&
  VILLAGE_PLACES.every(place => {
    const { x, z } = toPlace(place, spot);
    return Math.abs(x) > place.size.halfX + 0.5 || Math.abs(z) > place.size.halfZ + 0.5;
  });

const CLUSTERS = [
  [-2.56, 14.45],
  [3.46, 15.32],
  [5.7, 11.93],
  [-7.78, 10.91],
  [-11.5, 5.45],
  [7.31, 4.09],
  [-4.29, -8.6],
  [4.13, -8.22],
  [10.65, -12.08],
  [15, 9.6],
  [-15.82, -9.66],
  [-6.68, 17.42],
  [6.41, 18.78],
];

/** 돌과 바닥 그늘이 같은 위치와 폭을 쓰도록 무리마다 큰 돌을 중심으로 조약돌을 배치합니다. */
export const MEADOW_ROCKS = CLUSTERS.flatMap(([cx, cz], group) => {
  const turn = scatter(group, 72) * 2 * Math.PI;
  return [0.38, 0.22, 0.15, 0.108].flatMap((radius, i) => {
    const key = group * 4 + i;
    const angle = turn + i * 2.4;
    const distance = [0, 0.42, 0.36, 0.58][i];
    const x = cx + Math.sin(angle) * distance;
    const z = cz + Math.cos(angle) * distance;
    if (!isMeadow({ x, z })) return [];
    const size = radius * (0.8 + scatter(group, i) * 0.38);
    const width = size * (1.09 + scatter(key, 11) * 0.39);
    const height = size * (i === 0 ? 0.78 + scatter(group, 35) * 0.41 : 0.64);
    return [{ x, z, key, size, width, height, turn: scatter(key, 9) * Math.PI }];
  });
});
