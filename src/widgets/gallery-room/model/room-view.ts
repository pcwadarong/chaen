import { stepSpring } from '@/widgets/gallery-room/model/spring';

export type Point = readonly [x: number, y: number, z: number];

/** 바라보는 점의 둘레를 도는 카메라입니다. 각도는 라디안입니다. */
export type RoomView = {
  distance: number;
  pitch: number;
  target: { x: number; y: number; z: number };
  yaw: number;
};

/** 카메라의 자리와 세 방향입니다. `back`은 바라보는 쪽의 반대입니다. */
export type CameraPose = { back: Point; position: Point; right: Point; up: Point };

/** 화면의 세로 시야각(도)과 가로세로 비율입니다. */
export type Lens = { aspect: number; fov: number };

const SETTLED_DISTANCE = 0.0004;
const SETTLED_SPEED = 0.004;
const VIEW_KEYS = ['distance', 'pitch', 'yaw'] as const;
const AXES = ['x', 'y', 'z'] as const;

/** 두 방향의 내적입니다. */
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * 시점을 만듭니다.
 *
 * @param target 바라보는 점입니다.
 * @param pitch 내려다보는 각도입니다.
 * @returns 거리와 좌우 각도가 0인 시점입니다.
 */
export const createView = ([x, y, z]: Point, pitch: number): RoomView => ({
  distance: 0,
  pitch,
  target: { x, y, z },
  yaw: 0,
});

/**
 * 목표 시점에 다 왔는지 확인합니다. 멈춘 동안에는 그리지 않기 위해 씁니다.
 *
 * @param now 지금 시점입니다.
 * @param velocity 지금 속도입니다.
 * @param goal 목표 시점입니다.
 * @returns 거의 도착했고 거의 멈췄으면 참입니다.
 */
export const isSettled = (now: RoomView, velocity: RoomView, goal: RoomView) =>
  Math.abs(now.distance - goal.distance) +
    Math.abs(now.pitch - goal.pitch) +
    Math.abs(now.yaw - goal.yaw) +
    Math.hypot(...AXES.map(axis => now.target[axis] - goal.target[axis])) <
    SETTLED_DISTANCE &&
  Math.abs(velocity.distance) +
    Math.hypot(...AXES.map(axis => velocity.target[axis])) +
    Math.abs(velocity.pitch) +
    Math.abs(velocity.yaw) <
    SETTLED_SPEED;

/**
 * 시점을 목표로 한 걸음 옮깁니다. `now`와 `velocity`를 그 자리에서 고칩니다.
 *
 * @param now 지금 시점입니다.
 * @param velocity 지금 속도입니다.
 * @param goal 목표 시점입니다.
 * @param rate 클수록 빨리 도착합니다.
 * @param delta 지난 시간(초)입니다. 무한하면 바로 도착합니다.
 * @param distanceRate 확대와 축소에 적용할 속도입니다. 생략하면 시선 이동과 같은 속도를 씁니다.
 */
export const moveView = (
  now: RoomView,
  velocity: RoomView,
  goal: RoomView,
  rate: number,
  delta: number,
  distanceRate = rate,
) => {
  if (!Number.isFinite(delta)) {
    VIEW_KEYS.forEach(key => {
      now[key] = goal[key];
      velocity[key] = 0;
    });
    AXES.forEach(axis => {
      now.target[axis] = goal.target[axis];
      velocity.target[axis] = 0;
    });
    return;
  }

  VIEW_KEYS.forEach(key => {
    const spring = { value: now[key], velocity: velocity[key] };
    stepSpring(spring, goal[key], key === 'distance' ? distanceRate : rate, delta);
    now[key] = spring.value;
    velocity[key] = spring.velocity;
  });
  AXES.forEach(axis => {
    const spring = { value: now.target[axis], velocity: velocity.target[axis] };
    stepSpring(spring, goal.target[axis], rate, delta);
    now.target[axis] = spring.value;
    velocity.target[axis] = spring.velocity;
  });
};

/**
 * 시점에서 카메라의 자리와 방향을 정합니다.
 *
 * @param view 시점입니다.
 * @returns 방의 좌표로 적은 카메라의 자리와 세 방향입니다.
 */
export const resolvePose = ({ distance, pitch, target, yaw }: RoomView): CameraPose => {
  const back: Point = [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  ];

  return {
    back,
    position: [
      target.x + back[0] * distance,
      target.y + back[1] * distance,
      target.z + back[2] * distance,
    ],
    right: [Math.cos(yaw), 0, -Math.sin(yaw)],
    up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
  };
};

/**
 * 방의 한 점이 화면의 어디에 보이는지 구합니다.
 *
 * @param pose 카메라입니다.
 * @param lens 시야각과 화면 비율입니다.
 * @param point 방의 한 점입니다. 카메라 앞에 있어야 합니다.
 * @returns 화면의 왼쪽 위가 0, 오른쪽 아래가 1인 자리입니다.
 */
export const projectPoint = (
  { back, position, right, up }: CameraPose,
  { aspect, fov }: Lens,
  [x, y, z]: Point,
) => {
  const offset: Point = [x - position[0], y - position[1], z - position[2]];
  const halfHeight = -dot(offset, back) * Math.tan((fov * Math.PI) / 360);

  return {
    x: (dot(offset, right) / (halfHeight * aspect) + 1) / 2,
    y: (1 - dot(offset, up) / halfHeight) / 2,
  };
};

/**
 * 화면의 한 점에서 방 안으로 뻗는 방향입니다.
 *
 * @param pose 카메라입니다.
 * @param lens 시야각과 화면 비율입니다.
 * @param screen 화면의 왼쪽 위가 0, 오른쪽 아래가 1인 자리입니다.
 * @returns 길이가 1인 방향입니다.
 */
export const resolveRay = (
  { back, right, up }: CameraPose,
  { aspect, fov }: Lens,
  screen: { x: number; y: number },
): Point => {
  const tanHalfFov = Math.tan((fov * Math.PI) / 360);
  const across = (screen.x * 2 - 1) * tanHalfFov * aspect;
  const upward = (1 - screen.y * 2) * tanHalfFov;
  const at = (axis: 0 | 1 | 2) => right[axis] * across + up[axis] * upward - back[axis];
  const ray: Point = [at(0), at(1), at(2)];
  const length = Math.hypot(...ray);

  return [ray[0] / length, ray[1] / length, ray[2] / length];
};
