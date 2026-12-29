import {
  BoundingBox,
  Color,
  Entity,
  Ray,
  SHADOW_VSM_16F,
  SHADOWUPDATE_THISFRAME,
  StandardMaterial,
  Vec3,
} from 'playcanvas';

import { resolveDayTime } from '@/entities/scene/model/day-time';
import { INTERIOR_MAPS, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { loadTextures } from '@/entities/scene/model/playcanvas/load-room-files';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import { dragRadians, KEY_TURN_SPEED, KEY_ZOOM_SPEED } from '@/entities/walker/model/camera-input';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { listenLook } from '@/entities/walker/model/listen-look';
import { createDetail } from '@/entities/walker/model/playcanvas/create-detail';
import { createFigure } from '@/entities/walker/model/playcanvas/create-figure';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { createOfficeClock } from '@/entities/walker/model/playcanvas/office-clock';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { ROOM_BACKGROUND } from '@/entities/walker/model/playcanvas/room-floor';
import { deskBatch, mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import { createWalker, speedOf, stepWalker, toGround } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import {
  nearbyStation,
  OFFICE_DOORWAY,
  OFFICE_ENTRY,
  OFFICE_GROUND,
  OFFICE_PACE,
  type OfficeStation,
  officeView,
  printerFrame,
  type PrinterState,
} from '@/widgets/office/model/office';
import { officeFloor } from '@/widgets/office/model/playcanvas/office-floor';
import { addOfficeFurniture } from '@/widgets/office/model/playcanvas/office-furniture';
import { addOfficeProps } from '@/widgets/office/model/playcanvas/office-props';
import { addOfficeWalls } from '@/widgets/office/model/playcanvas/office-walls';

export type OfficeProps = {
  input: WalkInputSource;
  isLeaving: boolean;
  isSettingsOpen: boolean;
  station: OfficeStation | null;
  print: PrinterState;
  bleed: number;
  reduced: boolean;
  /** 문간으로 걸어 나갈 때 한 번만 부릅니다. */
  onExit: () => void;
  onReady: () => void;
  onFirstStep: () => void;
  onNearby: (id: OfficeStation | null) => void;
  onPick: (id: OfficeStation | 'paper') => void;
};
const interactive: [OfficeStation, BoundingBox][] = [
  ['game', new BoundingBox(new Vec3(-2.55, 1.05, 0.32), new Vec3(0.299, 0.355, 0.238))],
  ['resume', new BoundingBox(new Vec3(0, DESK_HEIGHT + 0.19, 0), new Vec3(0.73, 0.216, 0.47))],
  ['printer', new BoundingBox(new Vec3(2.42, 1.5, -1.36), new Vec3(0.49, 0.28, 0.5))],
];
const paper = new BoundingBox(new Vec3(2.385, 1.295, -0.974), new Vec3(0.256, 0.09, 0.185));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 한 장면 안에서 걸을 때와 사무실 물건을 들여다볼 때의 시점을 이어 줍니다. 초당 위치 갱신은 React 밖에서 처리합니다. */
export const startOffice = async (
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  getProps: () => OfficeProps,
  visible: () => boolean,
) => {
  const time = resolveDayTime(
    new Date().getHours(),
    new URLSearchParams(window.location.search).get('time'),
  );
  const app = await createRoomApp(canvas, signal);
  const [detail, maps] = await Promise.all([
    loadRoomDetail(signal),
    loadTextures(
      app.graphicsDevice,
      { ...INTERIOR_MAPS, backdrop: { color: true, path: WINDOW_VIEWS[time] } },
      signal,
    ),
  ]);
  signal.throwIfAborted();
  const device = app.graphicsDevice;
  const night = time === 'evening';
  const painted = new StandardMaterial();
  painted.diffuseVertexColor = true;
  painted.vertexColorGamma = true;
  createDetail(
    device,
    detail,
    { sky: ['#bad8fc', '#ffddaa', '#ffc682'], glow: '#ffcd7b', lamp: night ? 0.32 : 0.135 },
    [
      [-1.19, 2.452, -1.988],
      [1.19, 2.452, -1.988],
      [-1.045, 1.49, -0.086],
    ],
  )(painted);
  app.scene.ambientLight = new Color().fromString(night ? '#77748f' : '#b9aca2');
  const sun = new Entity('office-sun', app);
  sun.addComponent('light', {
    type: 'directional',
    color: new Color().fromString(night ? '#c6d6ff' : time === 'sunset' ? '#ffdac0' : '#fff0d9'),
    intensity: night ? 0.44 : 0.83,
    castShadows: true,
    shadowType: SHADOW_VSM_16F,
    shadowResolution: 1024,
    shadowUpdateMode: SHADOWUPDATE_THISFRAME,
    shadowDistance: 24,
    shadowBias: 0.12,
    normalOffsetBias: 0.12,
    vsmBias: 0.045,
    vsmBlurSize: 7,
  });
  sun.setEulerAngles(0, -34, 0);
  sun.rotateLocal(52, 0, 0);
  app.root.addChild(sun);

  const root = new Entity('office', app);
  app.root.addChild(root);
  officeFloor(app, root, maps, night);
  addOfficeWalls(app, root, painted, maps.backdrop);
  const furniture = deskBatch();
  addOfficeFurniture(furniture);
  const props = addOfficeProps(app, root, furniture, painted);
  mountPart(app, root, 'office-furniture', furniture.build(device), painted);
  const tick = createOfficeClock(root);
  app.root.once('destroy', () => {
    painted.destroy();
    for (const map of Object.values(maps)) map.destroy();
  });

  const camera = new Entity('camera', app);
  camera.addComponent('camera', {
    nearClip: 0.04,
    farClip: 55,
    clearColor: new Color().fromString(ROOM_BACKGROUND),
  });
  app.root.addChild(camera);
  const lens = camera.camera!;
  const walker = createWalker(OFFICE_ENTRY, 0);
  const figure = createFigure(app, painted, OFFICE_PACE.run.speed);
  app.root.addChild(figure.root);
  const { input } = getProps();

  let hasLeft = false;
  let hasWalked = false;
  /** 설정이나 화면 전환이 장면을 덮으면 물건을 고를 수 없습니다. */
  const isCovered = () => {
    const { isLeaving, isSettingsOpen } = getProps();
    return hasLeft || isLeaving || isSettingsOpen || !visible();
  };
  /** 물건을 들여다볼 때도 걷기와 시점 조작을 멈춥니다. */
  const isAway = () => getProps().station !== null || isCovered();
  const stopKeys = input.listen(isAway);
  let nearby: OfficeStation | null = null;
  let refreshScene = true;
  let settleWalk = 0;
  let focus = 0,
    walkYaw = 0;
  let target: OfficeStation = 'game';
  let last: OfficeProps | undefined;
  let start = 0;
  let previousProgress = -1,
    previousLed = '';
  const goal = { yaw: 0, pitch: 0.211, zoom: 1 };
  const look = { ...goal };

  const aim = (turn: number, pitch: number, zoom: number) => {
    goal.yaw = clamp(goal.yaw + turn, -0.42, 0.42);
    goal.pitch = clamp(goal.pitch + pitch, 0.06, 0.89);
    goal.zoom = clamp(goal.zoom * zoom, 0.87, 2.88);
  };
  const stopLook = listenLook(canvas, {
    onDrag: (x, y) => {
      if (!isAway())
        aim(-dragRadians(x, canvas.clientHeight), dragRadians(y, canvas.clientHeight), 1);
    },
    onZoom: factor => {
      if (!isAway()) aim(0, 0, factor);
    },
  });
  let tap: PointerEvent | null = null;
  const pick = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();

    const x = event.clientX - bounds.left,
      y = event.clientY - bounds.top;
    const origin = lens.screenToWorld(x, y, 0.05);
    const ray = new Ray(origin, lens.screenToWorld(x, y, 2).sub(origin).normalize());
    const { station, print } = getProps();
    if (station)
      return station === 'printer' && print === 'ready' && paper.intersectsRay(ray)
        ? 'paper'
        : undefined;
    return interactive.find(([, box]) => box.intersectsRay(ray))?.[0];
  };
  canvas.addEventListener(
    'pointerdown',
    event => {
      tap = event.isPrimary && event.button === 0 && !isCovered() ? event : null;
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    event => {
      if (isCovered()) return;
      if (tap && Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) > 6)
        tap = null;
      if (!event.buttons && event.pointerType === 'mouse')
        canvas.style.cursor = pick(event) !== undefined ? 'pointer' : 'grab';
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    event => {
      if (tap?.pointerId !== event.pointerId) return;
      tap = null;
      if (isCovered()) return;
      const target = pick(event);
      if (target !== undefined) getProps().onPick(target);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointercancel',
    () => {
      tap = null;
    },
    { signal },
  );
  followSceneQuality(app, canvas, signal, () => {
    refreshScene = true;
  });
  device.on('devicerestored', () => {
    refreshScene = true;
  });
  signal.addEventListener(
    'abort',
    () => {
      stopLook();
      stopKeys();
    },
    { once: true },
  );
  app.once('postrender', () => getProps().onReady());
  app.on('update', (elapsed: number) => {
    const scene = getProps();
    const { station, print, reduced, bleed, isSettingsOpen, isLeaving } = scene;
    if (hasLeft || isLeaving || !visible() || station === 'resume') {
      refreshScene = true;
      return;
    }
    // 설정 창을 닫은 뒤 남은 속도로 문간까지 미끄러지지 않게 합니다.
    if (isSettingsOpen && !last?.isSettingsOpen) {
      tap = null;
      input.release();
      walker.velocity.x = 0;
      walker.velocity.z = 0;
    }
    const canWalk = !station && !isSettingsOpen;
    const dt = Math.min(0.05, elapsed);
    const now = performance.now();
    if (last?.print !== print) start = now;
    const frame = printerFrame(print, now - start, reduced);
    const printChanged = frame.progress !== previousProgress || frame.led !== previousLed;
    const stick = input.readMove();
    const keys = input.readLook();
    const walking = Boolean(stick.x || stick.y);
    if (canWalk && walking && !hasWalked) {
      hasWalked = true;
      scene.onFirstStep();
    }
    if (canWalk && (keys.turn || keys.zoom))
      aim(keys.turn * KEY_TURN_SPEED * dt, 0, Math.exp(keys.zoom * KEY_ZOOM_SPEED * dt));
    if (canWalk && (walking || speedOf(walker) > 0.02 || !walker.isGrounded)) settleWalk = 0.45;
    const step = canWalk && settleWalk > 0;
    const cameraMoving =
      look.yaw !== goal.yaw ||
      look.pitch !== goal.pitch ||
      look.zoom !== goal.zoom ||
      focus !== Number(!!station);
    const clockChanged = tick();
    const change =
      refreshScene ||
      step ||
      cameraMoving ||
      last?.isSettingsOpen !== isSettingsOpen ||
      last?.station !== station ||
      last?.bleed !== bleed ||
      last?.reduced !== reduced;
    if (!change && !clockChanged && !printChanged && last?.print === print) return;
    previousProgress = frame.progress;
    previousLed = frame.led;
    last = scene;
    if (change) sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
    props.update(frame.progress, frame.led);
    const ease = reduced ? 1 : 1 - Math.exp(-12 * dt);
    const blend = (v: number, end: number) =>
      Math.abs(v - end) < 0.0002 ? end : v + (end - v) * ease;
    look.yaw = blend(look.yaw, goal.yaw);
    look.zoom = blend(look.zoom, goal.zoom);
    look.pitch = blend(look.pitch, goal.pitch);
    if (station) target = station;
    focus = blend(focus, station ? 1 : 0);
    if (canWalk && (step || refreshScene)) {
      settleWalk = Math.max(0, settleWalk - dt);
      stepWalker(
        walker,
        { isRunning: stick.isRunning, move: toGround(walkYaw, stick), jump: false },
        dt,
        OFFICE_GROUND,
        OFFICE_PACE,
      );
      if (isSteppingOut(OFFICE_DOORWAY, walker, walking)) {
        hasLeft = true;
        input.release();
        scene.onExit();
      }
      const next = nearbyStation(walker);
      if (next !== nearby) {
        nearby = next;
        scene.onNearby(next);
      }
    }
    if (!station && (step || refreshScene)) figure.pose(walker, dt, reduced);
    refreshScene = false;
    figure.root.enabled = focus < 0.24;
    const height = Math.max(1, canvas.clientHeight - 2 * bleed);
    const aspect = Math.max(0.31, canvas.clientWidth / height);
    const view = officeView(walker, aspect, look, focus, target);
    camera.setPosition(view.x, view.y, view.z);
    camera.setEulerAngles((-view.pitch * 180) / Math.PI, (view.yaw * 180) / Math.PI, 0);
    walkYaw = view.yaw;
    lens.fov = widenFov(view.fov, canvas.clientHeight / height);
    app.renderNextFrame = true;
  });
  app.start();
};
