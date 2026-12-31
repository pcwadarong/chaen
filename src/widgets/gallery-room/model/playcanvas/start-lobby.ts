import { BoundingBox, type CameraComponent, Ray, Vec3 } from 'playcanvas';

import { createRoomAvatar } from '@/entities/character/lib/playcanvas/room-avatar';
import type { GalleryHallId } from '@/entities/gallery/model/halls';
import {
  createDrawnTexture,
  loadTextures,
} from '@/entities/scene/model/playcanvas/load-room-files';
import type { Portrait } from '@/entities/scene/model/portrait';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import {
  dragRadians,
  KEY_TURN_SPEED,
  KEY_ZOOM_SPEED,
  wheelFactor,
} from '@/entities/walker/model/camera-input';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { type RoomProp, stepRoomProps } from '@/entities/walker/model/playcanvas/room-motion';
import { createWalker } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { TAP_DISTANCE } from '@/shared/lib/dom/tap';
import { loadModel } from '@/shared/lib/playcanvas/load-model';
import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  clampLobbyLook,
  clampLobbyYaw,
  type LobbyDoorAccess,
  type LobbySpec,
  type LobbyTarget,
  resolveLobbyView,
} from '@/widgets/gallery-room/model/lobby';
import {
  createLobbyGround,
  findLobbyNearby,
  LOBBY_PACE,
  type LobbyNearby,
  type LobbySpot,
} from '@/widgets/gallery-room/model/lobby-walk';
import { createLobby } from '@/widgets/gallery-room/model/playcanvas/create-lobby';
import { resolveRoomMood } from '@/widgets/gallery-room/model/room-lights';
import type { RoomTime } from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';
import { createRoomWalkStep } from '@/widgets/gallery-room/model/room-walk';
import { stepSpring } from '@/widgets/gallery-room/model/spring';

const TURN_RATE = 9;
const SETTLED_YAW = 0.0002;
/** 카메라가 캐릭터를 뒤따르는 빠르기와, 처음 걸을 때 홀 전체에서 다가가는 빠르기입니다. */
const FOLLOW_RATE = 7;
const APPROACH_RATE = 2.6;
/** 카메라가 이만큼(m) 안으로 따라붙으면 멈춘 것으로 봅니다. */
const SETTLED = 0.002;
/** 이름판 글자를 그리는 캔버스의 높이입니다. */
const LABEL_PIXELS = 96;
const LABEL_FONT = 'Georgia, "Times New Roman", serif';

export type LobbyProps = {
  portrait?: Portrait;
  /** 관마다 방문자에게 문이 어떤지입니다. */
  accessOf: (hallId: GalleryHallId) => LobbyDoorAccess;
  /** 막대 뒤로 위와 아래에 각각 더 그린 높이입니다. */
  bleed: number;
  /** Tab으로 고른 것의 번호입니다. 고르지 않았으면 -1입니다. */
  focusedIndex: number;
  /** 입장 코드 창이 열려 있거나 관으로 가는 중이면 걷지 않습니다. */
  isPaused: boolean;
  /** 문 위 이름판에 쓸 관 이름입니다. */
  nameOf: (hallId: GalleryHallId) => string;
  onActivate: (index: number) => void;
  /** 문간으로 걸어 나가면 부릅니다. */
  onExit: () => void;
  reducedMotion: boolean;
  spec: LobbySpec;
  targets: readonly LobbyTarget[];
};

type StartLobbyParams = {
  canvas: HTMLCanvasElement;
  getProps: () => LobbyProps;
  input: WalkInputSource;
  isVisible: () => boolean;
  /** 바로 쓸 수 있는 것이 바뀌면 부릅니다. 멀어지면 null입니다. */
  onNearby: (nearby: LobbyNearby) => void;
  /** 로비의 첫 프레임을 그린 뒤 부릅니다. */
  onPropsReady: (props: readonly RoomProp[]) => void;
  onReady: () => void;
  signal: AbortSignal;
  /** 처음 설 자리입니다. 걸은 자리를 여기에 적어, 로비를 다시 만들어도 이어 걷습니다. */
  spot: LobbySpot;
  time: RoomTime;
};

/** 이름판의 글자를 그립니다. 바탕은 모델의 이름판과 같은 색으로 채웁니다. */
const drawLabel =
  (text: string, color: string): DrawTexture =>
  (context, width, height) => {
    context.fillStyle = '#f7e6c8';
    context.fillRect(0, 0, width, height);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.letterSpacing = '4px';
    context.font = `700 ${height * 0.66}px ${LABEL_FONT}`;
    context.fillText(text.toUpperCase(), width / 2, height * 0.54, width * 0.94);
  };

/**
 * 로비를 PlayCanvas로 그리기 시작합니다. 움직이는 것이 있을 때만 그립니다.
 *
 * @returns 로비를 다시 그리게 하는 함수입니다.
 * @throws 그래픽 장치를 못 만들거나 파일을 못 받으면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const startLobby = async ({
  canvas,
  getProps,
  input,
  isVisible,
  onNearby,
  onReady,
  onPropsReady,
  signal,
  spot,
  time,
}: StartLobbyParams) => {
  const { accessOf, nameOf, spec } = getProps();
  const app = await createRoomApp(canvas, signal);
  const device = app.graphicsDevice;
  const { grain, tile, weave } = spec.assets.maps;
  const [source, { backdrop, ...maps }] = await Promise.all([
    loadModel(app, spec.assets.model, signal),
    loadTextures(
      device,
      { backdrop: { color: true, path: spec.backdrop.maps[time] }, grain, tile, weave },
      signal,
    ),
  ]);
  if (signal.aborted) throw signal.reason;

  const lobby = createLobby({
    accessOf,
    app,
    backdrop,
    labels: spec.doors.map(({ hallId }) =>
      createDrawnTexture(
        device,
        drawLabel(nameOf(hallId), spec.label.color),
        Math.round((LABEL_PIXELS * spec.label.width) / spec.label.height),
        LABEL_PIXELS,
      ),
    ),
    maps: { grain: maps.grain, tile: maps.tile, weave: maps.weave },
    mood: resolveRoomMood(time, spec.lighting.moods),
    source,
    spec,
    time,
  });
  const camera = lobby.camera.camera as CameraComponent;
  const yaw = { value: 0, velocity: 0 };
  let goalYaw = 0;
  const tilt = { value: 0, velocity: 0 };
  const zoom = { value: 1, velocity: 0 };
  let goal = { tilt: 0, zoom: 1 };
  let isDirty = true;
  const ground = createLobbyGround(spec, accessOf);
  const upstairs = ground.floorAt(0, spec.bounds.back);
  const walker = createWalker(spot, ground.floorAt(spot.x, spot.z));
  /** 카메라가 뒤따르는 발의 자리입니다. */
  const trail = { x: walker.x, y: walker.y, z: walker.z };
  /** 0이면 홀 전체를 보고, 1이면 캐릭터를 따라갑니다. */
  const closeness = { value: spot.isFollowed ? 1 : 0, velocity: 0 };
  let nearby: LobbyNearby = null;
  let hasLeft = false;
  const stepWalk = createRoomWalkStep(walker, ground, LOBBY_PACE);
  /** 화면에서 민 방향을 땅의 방향으로 바꿀, 지금 카메라의 각도입니다. */
  let shownYaw = 0;
  const pointers = new Map<number, { x: number; y: number }>();
  let tapStart: { x: number; y: number } | null = null;
  let isTap = false;

  /** 다음 프레임을 그리게 합니다. */
  const invalidate = () => {
    isDirty = true;
  };

  const stopKeys = input.listen(() => getProps().isPaused);

  /** 좌우로 돌릴 각도를 정합니다. 따라갈 때는 캐릭터의 둘레로 더 돌아봅니다. */
  const turnTo = (angle: number) => {
    const { maxYaw } = spec.camera.walk;
    goalYaw = spot.isFollowed
      ? Math.min(maxYaw, Math.max(-maxYaw, angle))
      : clampLobbyYaw(spec.camera, measureScreen().aspect, angle);
    invalidate();
  };

  /** 위아래 회전과 줌은 걷기 시작할 때도 같은 입력값을 이어받습니다. */
  const adjust = (angle: number, factor: number) => {
    goal = clampLobbyLook({ tilt: goal.tilt + angle, zoom: goal.zoom * factor }, spot.isFollowed);
    invalidate();
  };

  /** 막대에 가리지 않는 화면의 비율입니다. */
  const measureScreen = () => {
    const { clientHeight, clientWidth } = canvas;
    const visibleHeight = Math.max(clientHeight - 2 * getProps().bleed, 1);

    return { aspect: clientWidth / visibleHeight, stretch: clientHeight / visibleHeight };
  };

  const avatar = createRoomAvatar({
    ...lobby.avatar,
    pace: LOBBY_PACE,
    app,
    camera: lobby.camera,
    canvas,
    invalidate,
    signal,
    walker,
  });
  app.on('update', (delta: number) => {
    if (!isVisible()) return;
    const { focusedIndex, isPaused, portrait, reducedMotion, targets } = getProps();
    if (avatar.preview(portrait, reducedMotion)) {
      lobby.setFeet(walker, avatar.visible);
      return;
    }

    const stick = input.readMove();
    const jump = input.takeJump() && !isPaused;
    const isWalking = !isPaused && (stick.x !== 0 || stick.y !== 0);
    const { turn, zoom: keyZoom } = input.readLook();
    if (isPaused) {
      pointers.clear();
      tapStart = null;
      isTap = false;
    } else {
      const elapsed = Math.min(delta, 0.05);
      if (turn !== 0) turnTo(goalYaw - turn * KEY_TURN_SPEED * elapsed);
      if (keyZoom !== 0) adjust(0, Math.exp(keyZoom * KEY_ZOOM_SPEED * elapsed));
    }
    if (stepRoomProps(lobby.props, Math.min(delta, 0.05), reducedMotion))
      app.renderNextFrame = true;
    const walked = stepWalk(delta, shownYaw, isWalking ? stick : null, jump);
    if (!isDirty && !walked) return;

    if (isWalking) spot.isFollowed = true;
    Object.assign(spot, { heading: walker.heading, x: walker.x, z: walker.z });
    if (!hasLeft && isSteppingOut(spec.walk.doorway, walker, isWalking)) {
      hasLeft = true;
      getProps().onExit();
    }
    avatar.pose(delta, reducedMotion);
    lobby.setFeet(walker, avatar.visible);
    const nextNearby = findLobbyNearby(spec, walker, nearby);
    if (nextNearby !== nearby) {
      nearby = nextNearby;
      onNearby(nearby);
    }

    const { aspect, stretch } = measureScreen();
    const step = Math.min(delta, 0.1);
    const goalCloseness = spot.isFollowed ? 1 : 0;
    if (reducedMotion) {
      Object.assign(tilt, { value: goal.tilt, velocity: 0 });
      Object.assign(zoom, { value: goal.zoom, velocity: 0 });
      Object.assign(yaw, { value: goalYaw, velocity: 0 });
      Object.assign(closeness, { value: goalCloseness, velocity: 0 });
    } else {
      stepSpring(tilt, goal.tilt, TURN_RATE, step);
      stepSpring(zoom, goal.zoom, TURN_RATE, step);
      stepSpring(yaw, goalYaw, TURN_RATE, step);
      stepSpring(closeness, goalCloseness, APPROACH_RATE, step);
    }
    // 뛰어오를 때 화면까지 튀지 않게, 높이는 발이 아니라 바닥을 따라갑니다.
    const goalTrail = { x: walker.x, y: ground.floorAt(walker.x, walker.z), z: walker.z };
    const follow = reducedMotion ? 1 : 1 - Math.exp(-FOLLOW_RATE * step);
    (['x', 'y', 'z'] as const).forEach(axis => {
      trail[axis] += (goalTrail[axis] - trail[axis]) * follow;
    });
    const feet: Point = [trail.x, trail.y, trail.z];
    const look = { tilt: tilt.value, zoom: zoom.value };
    const { fov, position, target } = resolveLobbyView(
      spec.camera,
      aspect,
      yaw.value,
      feet,
      look,
      closeness.value,
    );
    shownYaw = Math.atan2(position[0] - target[0], position[2] - target[2]);
    lobby.clearChandelier(closeness.value * Math.min(1, trail.y / upstairs));
    lobby.camera.setPosition(...position);
    lobby.camera.lookAt(...target);
    camera.fov = widenFov(fov, stretch);
    // 걸어서 앞에 섰을 때는 버튼이 알려 줍니다. Tab은 멀리 있는 문도 골라, 어느 문인지 테두리로 보입니다.
    const focused = targets[focusedIndex];
    lobby.setFocus(focused ? (focused.kind === 'booth' ? 'booth' : focused.door.hallId) : null);
    isDirty =
      Math.abs(tilt.value - goal.tilt) > SETTLED_YAW ||
      Math.abs(tilt.velocity) > SETTLED_YAW ||
      Math.abs(zoom.value - goal.zoom) > SETTLED ||
      Math.abs(zoom.velocity) > SETTLED ||
      Math.abs(yaw.value - goalYaw) > SETTLED_YAW ||
      Math.abs(yaw.velocity) > SETTLED_YAW ||
      Math.abs(closeness.value - goalCloseness) > SETTLED ||
      Math.hypot(goalTrail.x - trail.x, goalTrail.y - trail.y, goalTrail.z - trail.z) > SETTLED;
    app.renderNextFrame = true;
  });

  /** 문과 매표소를 먼저 확인하고, 빈 곳이면 소품을 누르는 동작을 찾습니다. */
  const pick = ({ clientX, clientY }: MouseEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    const [x, y] = [clientX - left, clientY - top];
    const from = camera.screenToWorld(x, y, camera.nearClip);
    const ray = new Ray(from, camera.screenToWorld(x, y, camera.farClip).sub(from).normalize());

    const index = getProps().targets.findIndex(target => {
      const { max, min } = target.kind === 'booth' ? spec.booth.pick : target.door.pick;
      const box = new BoundingBox();
      box.setMinMax(new Vec3(...min), new Vec3(...max));

      return box.intersectsRay(ray);
    });
    if (index >= 0) return () => getProps().onActivate(index);
    return lobby.props.find(
      prop =>
        prop.bounds.intersectsRay(ray) &&
        (prop.name !== 'chandelier' || lobby.isChandelierVisible()),
    )?.touch;
  };

  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    handle: (event: HTMLElementEventMap[K]) => void,
  ) => canvas.addEventListener(type, handle, { signal });
  /** 두 손가락의 간격입니다. 손가락을 바꿔 잡을 때는 이전 간격을 이어 쓰지 않습니다. */
  const gap = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  listen('pointerdown', event => {
    if (getProps().isPaused || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
    isTap = false;
    tapStart = pointers.size === 1 && event.isPrimary ? point : null;
  });
  listen('pointermove', event => {
    if (getProps().isPaused) return;
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType === 'mouse' && !pointers.size)
        canvas.style.cursor = pick(event) ? 'pointer' : '';
      return;
    }
    const before = pointers.size === 2 ? gap() : 0;
    const { clientX: x, clientY: y } = event;
    pointers.set(event.pointerId, { x, y });
    if (pointers.size !== 1) {
      const after = pointers.size === 2 ? gap() : 0;
      if (before > 0 && after > 0) adjust(0, after / before);
      return;
    }
    const origin = tapStart ?? previous;
    if (tapStart && Math.hypot(x - origin.x, y - origin.y) <= TAP_DISTANCE) return;
    tapStart = null;
    turnTo(goalYaw - dragRadians(x - origin.x, canvas.clientHeight));
    adjust(dragRadians(y - origin.y, canvas.clientHeight), 1);
  });
  listen('pointerup', event => {
    if (!pointers.delete(event.pointerId)) return;
    isTap =
      !!tapStart &&
      Math.hypot(event.clientX - tapStart.x, event.clientY - tapStart.y) <= TAP_DISTANCE;
    tapStart = null;
  });
  /** 정상적인 pointerup 뒤에도 캡처 해제가 오므로 이미 끝난 탭은 보존합니다. */
  const cancel = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    tapStart = null;
    isTap = false;
  };
  listen('pointercancel', cancel);
  listen('lostpointercapture', cancel);
  canvas.addEventListener(
    'wheel',
    event => {
      if (getProps().isPaused) return;
      event.preventDefault();
      tapStart = null;
      isTap = false;
      adjust(0, wheelFactor(event, canvas.clientHeight));
    },
    { passive: false, signal },
  );
  // 손을 뗄 때 창을 열면, 터치에서는 뒤따라오는 click이 창의 바탕에 떨어져 바로 닫힙니다.
  listen('click', event => {
    const action = isTap && !getProps().isPaused ? pick(event) : undefined;
    isTap = false;
    action?.();
  });
  listen('pointerleave', () => {
    canvas.style.cursor = '';
  });

  app.once('postrender', () => {
    onPropsReady([...lobby.props]);
    onReady();
  });
  // 잃었던 GPU 메모리를 되찾으면 찍어 둔 반사와 그림자는 비어 있습니다.
  device.on('devicerestored', () => {
    lobby.castShadows();
    lobby.captureReflection();
    invalidate();
  });
  followSceneQuality(app, canvas, signal, invalidate);
  signal.addEventListener(
    'abort',
    () => {
      stopKeys();
    },
    { once: true },
  );

  lobby.captureReflection();
  void app.precompile();
  app.start();

  return { invalidate };
};
