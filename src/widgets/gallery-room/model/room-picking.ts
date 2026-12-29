import type { RoomLamp } from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';

/** 누를 수 있거나 뒤를 가리는 것입니다. */
type PickOwner =
  | { index: number; kind: 'art' }
  | { kind: 'figure' }
  | { kind: 'lamp'; lamp: RoomLamp }
  | { kind: 'plant'; touch: () => void }
  | { kind: 'occluder' };

/** 앞에서만 눌리는 사각형입니다. 두 방향은 가운데에서 변까지의 거리만큼 깁니다. */
type QuadShape = { center: Point; shape: 'quad'; toRight: Point; toTop: Point };
/** 축에 나란한 상자입니다. */
type BoxShape = { max: Point; min: Point; shape: 'box' };

export type PickTarget = PickOwner & (BoxShape | QuadShape);
export type Picked = { index: number; isFigure: boolean; lamp?: RoomLamp; touch?: () => void };

const AXES = [0, 1, 2] as const;

/** 두 방향의 내적입니다. */
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 두 방향에 모두 수직인 방향입니다. */
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** 사각형의 앞면까지의 거리입니다. 빗나가면 `null`입니다. */
const hitQuad = (origin: Point, ray: Point, { center, toRight, toTop }: QuadShape) => {
  const normal = cross(toRight, toTop);
  const facing = dot(ray, normal);
  if (facing >= 0) return null;

  const toCenter: Point = [center[0] - origin[0], center[1] - origin[1], center[2] - origin[2]];
  const distance = dot(toCenter, normal) / facing;
  const across: Point = [
    ray[0] * distance - toCenter[0],
    ray[1] * distance - toCenter[1],
    ray[2] * distance - toCenter[2],
  ];
  const isInside =
    Math.abs(dot(across, toRight)) <= dot(toRight, toRight) &&
    Math.abs(dot(across, toTop)) <= dot(toTop, toTop);

  return isInside ? distance : null;
};

/** 상자에 들어가는 자리까지의 거리입니다. 빗나가거나 이미 안에 있으면 `null`입니다. */
const hitBox = (origin: Point, ray: Point, { max, min }: BoxShape) => {
  let enter = Number.NEGATIVE_INFINITY;
  let leave = Number.POSITIVE_INFINITY;

  for (const axis of AXES) {
    if (ray[axis] === 0) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null;
      continue;
    }
    const first = (min[axis] - origin[axis]) / ray[axis];
    const second = (max[axis] - origin[axis]) / ray[axis];
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
  }

  return enter >= 0 && enter <= leave ? enter : null;
};

/**
 * 카메라에서 뻗은 방향으로 처음 만나는 액자, 조명, 피규어를 고릅니다.
 *
 * @param targets 누를 수 있거나 뒤를 가리는 것입니다.
 * @param origin 카메라의 자리입니다.
 * @param ray 길이가 1인 방향입니다.
 * @param near 이 거리보다 가까운 것은 걷어내 보이지 않으므로 고르지 않습니다.
 * @returns 고른 것입니다. 액자가 아니면 `index`가 -1입니다.
 */
export const pickTarget = (
  targets: readonly PickTarget[],
  origin: Point,
  ray: Point,
  near: number,
): Picked => {
  // 모든 교점을 정렬하지 않고 가장 앞의 대상과 조명을 제외한 첫 대상만 찾습니다.
  let first: PickTarget | undefined;
  let closest = Infinity;
  let closestSolid = Infinity;
  let isFigure = false;
  for (const target of targets) {
    const distance =
      target.shape === 'quad' ? hitQuad(origin, ray, target) : hitBox(origin, ray, target);
    if (distance === null || distance < near) continue;
    if (distance < closest) {
      first = target;
      closest = distance;
    }
    // 조명의 넓은 선택 영역만 피규어 앞에 있으면 피규어를 고릅니다.
    if (target.kind !== 'lamp' && distance < closestSolid) {
      isFigure = target.kind === 'figure';
      closestSolid = distance;
    }
  }

  if (isFigure || !first) return { index: -1, isFigure };

  return {
    index: first.kind === 'art' ? first.index : -1,
    isFigure,
    ...(first.kind === 'plant' ? { touch: first.touch } : {}),
    ...(first.kind === 'lamp' ? { lamp: first.lamp } : {}),
  };
};
