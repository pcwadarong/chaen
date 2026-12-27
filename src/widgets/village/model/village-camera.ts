import { heightAt } from '@/widgets/village/model/village-ground';
import { isCovered } from '@/widgets/village/model/village-solids';
import {
  RUN_SPEED,
  shortestTurn,
  speedOf,
  type Walker,
} from '@/widgets/village/model/village-walk';

/** 걷는 사람을 뒤따르는 카메라입니다. 각도는 라디안이고, `yaw`가 0이면 남쪽에서 북쪽을 봅니다. */
export type FollowCamera = {
  /** 손으로 돌린 뒤 지난 시간입니다. 그동안은 저절로 돌지 않습니다. */
  idle: number;
  /** 가려서 `pitch`보다 더 올라간 각도입니다. 처음 그릴 때는 바로 맞추도록 `null`입니다. */
  lift: number | null;
  /** 더 올라갈 일이 없어진 뒤 지난 시간입니다. */
  settled: number;
  /** 손으로 고른 내려다보는 각도입니다. */
  pitch: number;
  /** 따라가는 땅의 높이입니다. 점프할 때 화면이 함께 튀지 않게 합니다. */
  targetY: number;
  yaw: number;
  zoom: number;
};

type Point = { x: number; y: number; z: number };

/** 바라보는 높이입니다. 캐릭터의 머리쯤입니다. */
const LOOK_HEIGHT = 1.25;
const START = { pitch: 0.2, zoom: 8 } as const;
const PITCH = { max: 1.15, min: 0.04 } as const;
const ZOOM = { max: 13, min: 3.2 } as const;
/** 화면 높이만큼 끌면 도는 각도입니다. */
const TURN_PER_HEIGHT = Math.PI * 1.1;
/** 키보드로 1초 동안 도는 각도와 다가가는 빠르기입니다. */
const KEY_TURN_SPEED = 1.9;
const KEY_ZOOM_SPEED = 1.1;
const HEIGHT_RESPONSE = 7;
const AUTO_TURN_AFTER = 1.2;
const AUTO_TURN_SPEED = 0.9;
/** 캐릭터와 카메라 사이를 살피는 간격(m)입니다. */
const SIGHT_STEP = 0.25;
/**
 * 가리면 올라가 내려다봅니다. `step`씩 올려 보며 트인 각도를 찾습니다.
 * `top`은 머리 위를 조금 넘어간 각도입니다. 바로 위에서 멈추면 처마 밑에 붙어 선 캐릭터가 가립니다.
 */
const LIFT = { spare: 0.06, step: 0.12, top: 1.9 } as const;
/** 머리 위에서 볼 때의 거리(m)입니다. 확대해 두었어도 가장 높은 지붕보다 위로 갑니다. */
const TOP_DISTANCE = 8.5;
/** 올라가고 내려오는 빠르기입니다. 나무 사이를 지날 때 출렁이지 않게, 트이고 조금 지나서 내려옵니다. */
const RISE_RESPONSE = 9;
const FALL_RESPONSE = 3;
const FALL_AFTER = 0.4;
/** 1초 동안 오르내리는 가장 큰 각도입니다. 없으면 가리는 순간 화면이 홱 돌아갑니다. */
const LIFT_SPEED = 4;
/** 카메라가 땅에서 떨어져 있는 높이(m)입니다. */
const GROUND_MARGIN = 0.25;

/** 값을 범위 안으로 맞춥니다. */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 걷는 사람의 뒤에서 시작하는 카메라입니다. */
export const createFollowCamera = (walker: Walker): FollowCamera => ({
  idle: Number.POSITIVE_INFINITY,
  lift: null,
  pitch: START.pitch,
  settled: 0,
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

/** 그 각도로 내려다볼 때의 카메라 자리와, 캐릭터까지 트였는지입니다. */
const lookFrom = ({ pitch, yaw, zoom }: FollowCamera, target: Point, viewPitch: number) => {
  const lift = clamp((viewPitch - pitch) / (LIFT.top - pitch), 0, 1);
  const distance = zoom + Math.max(0, TOP_DISTANCE - zoom) * lift;
  const at = (away: number) => ({
    x: target.x + Math.sin(yaw) * Math.cos(viewPitch) * away,
    y: target.y + Math.sin(viewPitch) * away,
    z: target.z + Math.cos(yaw) * Math.cos(viewPitch) * away,
  });
  const isClear = () => {
    for (let away = SIGHT_STEP; away < distance + SIGHT_STEP; away += SIGHT_STEP) {
      const { x, y, z } = at(Math.min(away, distance));
      if (isCovered(x, y, z)) return false;
    }

    return true;
  };

  return { isClear, position: at(distance) };
};

/** 캐릭터가 보이는 가장 가까운 각도입니다. 손으로 고른 각도부터 위로 찾습니다. */
const findPitch = (camera: FollowCamera, target: Point) => {
  const { pitch } = camera;
  if (lookFrom(camera, target, pitch).isClear()) return pitch;
  for (let raised = pitch + LIFT.step; raised < LIFT.top; raised += LIFT.step)
    if (lookFrom(camera, target, raised).isClear()) return Math.min(LIFT.top, raised + LIFT.spare);

  // 나뭇잎 밑에서는 위가 막혀, 낮춰야 보입니다.
  return lookFrom(camera, target, PITCH.min).isClear() ? PITCH.min : LIFT.top;
};

/**
 * 한 프레임을 따라갑니다. 건물이나 나무가 캐릭터를 가리면 위로 올라가 내려다보고, 트이면 돌아옵니다. `camera`를 그 자리에서 고칩니다.
 *
 * @param camera 카메라입니다.
 * @param walker 따라갈 사람입니다.
 * @param delta 지난 시간(초)입니다.
 * @param canAutoTurn 걷는 쪽으로 저절로 돌아도 되는지입니다. 움직임 줄이기 설정이면 거짓입니다.
 * @returns 카메라의 자리와, 내려다보는 각도 `pitch`입니다.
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
  const wanted = findPitch(camera, target) - camera.pitch;
  camera.lift ??= wanted;
  const isRising = wanted > camera.lift;
  camera.settled = isRising ? 0 : camera.settled + delta;
  if (isRising || camera.settled > FALL_AFTER) {
    const response = isRising ? RISE_RESPONSE : FALL_RESPONSE;
    const turn = (wanted - camera.lift) * (1 - Math.exp(-response * delta));
    camera.lift += clamp(turn, -LIFT_SPEED * delta, LIFT_SPEED * delta);
  }

  // 나뭇잎 밑에서는 `lift`가 음수라, 더 낮게 끌면 하늘을 볼 수 있습니다.
  const pitch = clamp(camera.pitch + camera.lift, PITCH.min, LIFT.top);
  // 한도를 넘은 만큼을 남겨 두면, 반대로 끌 때 한동안 움직이지 않습니다.
  camera.lift = pitch - camera.pitch;
  const { position } = lookFrom(camera, target, pitch);

  return {
    ...position,
    pitch,
    y: Math.max(position.y, heightAt(position.x, position.z) + GROUND_MARGIN),
  };
};
