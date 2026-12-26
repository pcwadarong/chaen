import { isCovered } from '@/widgets/village/model/village-solids';
import {
  RUN_SPEED,
  shortestTurn,
  speedOf,
  type Walker,
} from '@/widgets/village/model/village-walk';

/** 걷는 사람을 뒤따르는 카메라입니다. 각도는 라디안이고, `yaw`가 0이면 남쪽에서 북쪽을 봅니다. */
export type FollowCamera = {
  /** 지금 떨어진 거리입니다. 가리는 것이 있으면 `zoom`보다 가깝습니다. */
  distance: number;
  /** 손으로 돌린 뒤 지난 시간입니다. 그동안은 저절로 돌지 않습니다. */
  idle: number;
  pitch: number;
  /** 따라가는 땅의 높이입니다. 점프할 때 화면이 함께 튀지 않게 합니다. */
  targetY: number;
  yaw: number;
  zoom: number;
};

/** 바라보는 높이입니다. 캐릭터의 머리쯤입니다. */
const LOOK_HEIGHT = 1.25;
const START = { pitch: 0.2, zoom: 8 } as const;
const PITCH = { max: 1.15, min: 0.04 } as const;
const ZOOM = { max: 13, min: 3.2 } as const;
/** 등이 벽에 붙으면 머리 자리까지 다가갑니다. 더 멀리서 멈추면 벽 속이 보입니다. */
const NEAREST = 0.05;
/** 이보다 가까우면 캐릭터가 화면을 가립니다. */
export const HIDE_WALKER_WITHIN = 1.1;
/** 화면 높이만큼 끌면 도는 각도입니다. */
const TURN_PER_HEIGHT = Math.PI * 1.1;
/** 키보드로 1초 동안 도는 각도와 다가가는 빠르기입니다. */
const KEY_TURN_SPEED = 1.9;
const KEY_ZOOM_SPEED = 1.1;
const HEIGHT_RESPONSE = 7;
const RECOVER_RESPONSE = 5;
const AUTO_TURN_AFTER = 1.2;
const AUTO_TURN_SPEED = 0.9;
/** 가리는 것을 찾는 간격과, 가린 것 앞에 두는 여유입니다. */
const SIGHT_STEP = 0.25;
const SIGHT_MARGIN = 0.25;

/** 값을 범위 안으로 맞춥니다. */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 걷는 사람의 뒤에서 시작하는 카메라입니다. */
export const createFollowCamera = (walker: Walker): FollowCamera => ({
  distance: START.zoom,
  idle: Number.POSITIVE_INFINITY,
  pitch: START.pitch,
  targetY: walker.y,
  yaw: walker.heading - Math.PI,
  zoom: START.zoom,
});

/** 손으로 끈 만큼 둘레를 돕니다. */
export const dragCamera = (
  camera: FollowCamera,
  deltaX: number,
  deltaY: number,
  viewHeight: number,
) => {
  const perPixel = TURN_PER_HEIGHT / Math.max(viewHeight, 1);
  camera.yaw -= deltaX * perPixel;
  camera.pitch = clamp(camera.pitch + deltaY * perPixel, PITCH.min, PITCH.max);
  camera.idle = 0;
};

/** 다가가거나 물러납니다. 1보다 크면 다가갑니다. */
export const zoomCamera = (camera: FollowCamera, factor: number) => {
  camera.zoom = clamp(camera.zoom / factor, ZOOM.min, ZOOM.max);
};

/**
 * 키보드로 누르고 있는 만큼 돌고 다가갑니다.
 *
 * @param camera 카메라입니다. 그 자리에서 고칩니다.
 * @param look `turn`은 오른쪽이, `zoom`은 다가가는 쪽이 양수입니다.
 * @param delta 지난 시간(초)입니다.
 */
export const lookWithKeys = (
  camera: FollowCamera,
  { turn, zoom }: { turn: number; zoom: number },
  delta: number,
) => {
  if (zoom !== 0) zoomCamera(camera, Math.exp(zoom * KEY_ZOOM_SPEED * delta));
  if (turn === 0) return;
  camera.yaw -= turn * KEY_TURN_SPEED * delta;
  camera.idle = 0;
};

/**
 * 화면에서 민 방향을 땅의 방향으로 바꿉니다.
 *
 * @param yaw 카메라의 좌우 각도입니다.
 * @param stick 오른쪽과 위쪽이 양수인 방향입니다.
 */
export const toGround = (yaw: number, { x, y }: { x: number; y: number }) => ({
  x: x * Math.cos(yaw) - y * Math.sin(yaw),
  z: -x * Math.sin(yaw) - y * Math.cos(yaw),
});

/**
 * 한 프레임을 따라갑니다. `camera`를 그 자리에서 고칩니다.
 *
 * @param camera 카메라입니다.
 * @param walker 따라갈 사람입니다.
 * @param delta 지난 시간(초)입니다.
 * @param canAutoTurn 걷는 쪽으로 저절로 돌아도 되는지입니다. 움직임 줄이기 설정이면 거짓입니다.
 * @returns 카메라의 자리입니다.
 */
export const stepCamera = (
  camera: FollowCamera,
  walker: Walker,
  delta: number,
  canAutoTurn: boolean,
) => {
  camera.idle += delta;
  if (canAutoTurn && camera.idle > AUTO_TURN_AFTER) {
    // 옆으로 걸을 때만 천천히 돕니다. 카메라 쪽으로 걸을 때 뒤로 휙 돌지 않습니다.
    const side = Math.sin(shortestTurn(camera.yaw + Math.PI, walker.heading));
    camera.yaw += side * AUTO_TURN_SPEED * Math.min(1, speedOf(walker) / RUN_SPEED) * delta;
  }

  camera.targetY +=
    ((walker.isGrounded ? walker.y : Math.min(walker.y, camera.targetY)) - camera.targetY) *
    (1 - Math.exp(-HEIGHT_RESPONSE * delta));

  const target = { x: walker.x, y: camera.targetY + LOOK_HEIGHT, z: walker.z };
  const back = {
    x: Math.sin(camera.yaw) * Math.cos(camera.pitch),
    y: Math.sin(camera.pitch),
    z: Math.cos(camera.yaw) * Math.cos(camera.pitch),
  };
  const at = (distance: number) => ({
    x: target.x + back.x * distance,
    y: target.y + back.y * distance,
    z: target.z + back.z * distance,
  });

  let clear = camera.zoom;
  for (let distance = NEAREST; distance <= camera.zoom; distance += SIGHT_STEP) {
    const { x, y, z } = at(distance);
    if (isCovered(x, y, z, SIGHT_MARGIN)) {
      clear = Math.max(NEAREST, distance - SIGHT_STEP);
      break;
    }
  }
  // 가리면 바로 당기고, 트이면 천천히 물러납니다. 반대면 벽 속이 보입니다.
  camera.distance =
    clear < camera.distance
      ? clear
      : camera.distance + (clear - camera.distance) * (1 - Math.exp(-RECOVER_RESPONSE * delta));

  return at(camera.distance);
};
