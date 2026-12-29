import {
  Color,
  Entity,
  SHADOW_VSM_16F,
  SHADOWUPDATE_THISFRAME,
  StandardMaterial,
} from 'playcanvas';

import { resolveDayTime } from '@/entities/scene/model/day-time';
import { INTERIOR_MAPS, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { loadTextures } from '@/entities/scene/model/playcanvas/load-room-files';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import { dragRadians, KEY_TURN_SPEED, KEY_ZOOM_SPEED } from '@/entities/walker/model/camera-input';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { listenLook } from '@/entities/walker/model/listen-look';
import { createDetail } from '@/entities/walker/model/playcanvas/create-detail';
import { createFigure } from '@/entities/walker/model/playcanvas/create-figure';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { ROOM_BACKGROUND } from '@/entities/walker/model/playcanvas/room-floor';
import { polar } from '@/entities/walker/model/playcanvas/room-shapes';
import { createWalker, speedOf, stepWalker, toGround } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { LAB_ENTRY, resolveLabView } from '@/widgets/project-lab/model/lab-camera';
import { labChange, type LabScene } from '@/widgets/project-lab/model/lab-frame';
import {
  DESK,
  LAB_DOORWAY,
  LAB_GROUND,
  LAB_PACE,
  nearbyStation,
  type Station,
} from '@/widgets/project-lab/model/lab-walk';
import { createLabBook } from '@/widgets/project-lab/model/playcanvas/lab-book';
import { createLabDesk } from '@/widgets/project-lab/model/playcanvas/lab-desk';
import { WALL_LIGHTS } from '@/widgets/project-lab/model/playcanvas/lab-interior';
import { isOnDesk, type LabTarget, pickLab } from '@/widgets/project-lab/model/playcanvas/lab-pick';
import { createLabRoom } from '@/widgets/project-lab/model/playcanvas/lab-room';

export type LabProps = LabScene & {
  input: WalkInputSource;
  paused: boolean;
  /** 설정을 연 동안에는 걷지 않되, 고른 화질이 바로 보이게 계속 그립니다. */
  isSettingsOpen: boolean;
  onReady: () => void;
  onNearby: (station: Station | null) => void;
  onPick: (target: LabTarget) => void;
  /** 책상을 보는 동안 책상 밖의 빈 곳을 누르면 부릅니다. */
  onLeave: () => void;
  /** 문간으로 걸어 나가면 부릅니다. */
  onExit: () => void;
  onLoaded: (id: string | undefined) => void;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 한 장면 안에서 걸을 때와 컴퓨터를 들여다볼 때의 시점을 이어 줍니다. 초당 위치 갱신은 React 밖에서 처리합니다. */
export const startLab = async (
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  getProps: () => LabProps,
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
    { sky: ['#bad8fc', '#ffddaa', '#ffc682'], glow: '#ffcd7b', lamp: night ? 0.34 : 0.19 },
    [
      [-4.26, 1.936, -1.39],
      [DESK.x + 3.76 * DESK.scale, DESK.y + 2.53 * DESK.scale, DESK.z - 1.69 * DESK.scale],
      ...WALL_LIGHTS.map(a => [...polar(5.61, a, 3.51)] as [number, number, number]),
      [-1.98, 1.936, -1.39],
    ],
  )(painted);
  app.scene.ambientLight = new Color().fromString(night ? '#8a859a' : '#b4a9a1');
  const sun = new Entity('lab-sun', app);
  sun.addComponent('light', {
    type: 'directional',
    color: new Color().fromString(night ? '#c6d6ff' : time === 'sunset' ? '#ffdac0' : '#fff0d9'),
    intensity: night ? 0.44 : 0.83,
    castShadows: true,
    shadowType: SHADOW_VSM_16F,
    shadowResolution: 1024,
    shadowUpdateMode: SHADOWUPDATE_THISFRAME,
    shadowDistance: 19,
    shadowBias: 0.12,
    normalOffsetBias: 0.12,
    vsmBias: 0.045,
    vsmBlurSize: 7,
  });
  sun.setEulerAngles(0, -32, 0);
  sun.rotateLocal(52, 0, 0);
  app.root.addChild(sun);
  const room = createLabRoom(app, painted, maps, night);
  const desk = createLabDesk(app, painted);
  desk.root.setLocalPosition(DESK.x, DESK.y, DESK.z);
  desk.root.setLocalScale(DESK.scale, DESK.scale, DESK.scale);
  app.root.addChild(room.root);
  app.root.once('destroy', () => {
    painted.destroy();
    for (const map of Object.values(maps)) map.destroy();
  });
  app.root.addChild(desk.root);
  const camera = new Entity('camera', app);
  camera.addComponent('camera', {
    nearClip: 0.04,
    farClip: 55,
    clearColor: new Color().fromString(ROOM_BACKGROUND),
  });
  app.root.addChild(camera);
  const lens = camera.camera!;
  const walker = createWalker({ heading: Math.PI, x: 0, z: LAB_ENTRY.z }, 0);
  const figure = createFigure(app, painted, LAB_PACE.run.speed);
  app.root.addChild(figure.root);
  const { input } = getProps();
  const isAway = () => {
    const { atDesk, isSettingsOpen, paused } = getProps();
    return paused || isSettingsOpen || atDesk || !visible();
  };
  const stopKeys = input.listen(isAway);
  let nearby: Station | null = null;
  let hasLeft = false;
  let loadedId: string | undefined;
  let movingDisk = false;
  let refreshScene = true;
  let refreshPaper = false;
  let settleWalk = 0;
  let bookMotion: 'lift' | 'turn' | 'idle' = 'idle';
  const book = createLabBook(app, desk.root, painted, () => {
    refreshPaper = true;
  });
  let deskWeight = 0;
  let last: LabProps | undefined;
  const goal = { yaw: 0, pitch: LAB_ENTRY.pitch, zoom: 1 };
  const look = { ...goal };
  let walkYaw = 0;
  const aim = (turn: number, pitch: number, zoom: number) => {
    goal.yaw = clamp(goal.yaw + turn, -0.58, 0.58);
    goal.pitch = clamp(goal.pitch + pitch, 0.025, 0.94);
    goal.zoom = clamp(goal.zoom * zoom, 0.84, 3.55);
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
  /** 캔버스 안에서 누른 자리입니다. */
  const pointOf = (event: PointerEvent): [x: number, y: number] => {
    const { left, top } = canvas.getBoundingClientRect();
    return [event.clientX - left, event.clientY - top];
  };
  const pick = (event: PointerEvent) =>
    pickLab(lens, ...pointOf(event), getProps().atDesk, getProps().disks.length);
  canvas.addEventListener(
    'pointerdown',
    event => {
      tap = event.isPrimary && event.button === 0 ? event : null;
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    event => {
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
      if (tap?.pointerId !== event.pointerId || getProps().paused) return;
      tap = null;
      if (getProps().isSettingsOpen) return;
      const { atDesk, onLeave, onPick } = getProps();
      const target = pick(event);
      if (target !== undefined) onPick(target);
      else if (atDesk && !isOnDesk(lens, ...pointOf(event))) onLeave();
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
    const props = getProps();
    if (!visible() || (props.paused && !props.reading)) {
      refreshScene = true;
      return;
    }
    const dt = Math.min(0.05, elapsed);
    const { atDesk, disks, selected, reduced, bleed } = props;
    const change = labChange(last, props);
    last = props;
    const walking = !atDesk && !props.reading;
    const stick = input.readMove();
    const keys = input.readLook();
    if (walking && (keys.turn || keys.zoom))
      aim(keys.turn * KEY_TURN_SPEED * dt, 0, Math.exp(keys.zoom * KEY_ZOOM_SPEED * dt));

    // 걷기를 멈춘 뒤에만 팔다리가 제자리로 돌아오는 시간을 둡니다.
    if (walking && (stick.x || stick.y || speedOf(walker) > 0.02 || !walker.isGrounded))
      settleWalk = 0.45;
    const step = walking && settleWalk > 0;
    const moveCamera =
      look.yaw !== goal.yaw ||
      look.pitch !== goal.pitch ||
      look.zoom !== goal.zoom ||
      deskWeight !== Number(atDesk);
    const updateShadow =
      refreshScene ||
      change === 'scene' ||
      moveCamera ||
      step ||
      movingDisk ||
      bookMotion === 'lift';
    if (!updateShadow && !refreshPaper && change === 'idle' && bookMotion === 'idle') return;
    if (updateShadow) sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
    const updateFigure = walking && (step || refreshScene || change === 'scene');
    refreshScene = false;
    refreshPaper = false;
    const ease = reduced ? 1 : 1 - Math.exp(-12 * dt);
    const blend = (v: number, end: number) =>
      Math.abs(end - v) < 0.0002 ? end : v + (end - v) * ease;
    look.yaw = blend(look.yaw, goal.yaw);
    look.pitch = blend(look.pitch, goal.pitch);
    look.zoom = blend(look.zoom, goal.zoom);
    deskWeight = blend(deskWeight, atDesk ? 1 : 0);
    if (updateFigure) {
      settleWalk = Math.max(0, settleWalk - dt);
      stepWalker(
        walker,
        { isRunning: stick.isRunning, move: toGround(walkYaw, stick), jump: false },
        dt,
        LAB_GROUND,
        LAB_PACE,
      );
      figure.pose(walker, dt, reduced);
      if (!hasLeft && isSteppingOut(LAB_DOORWAY, walker, Boolean(stick.x || stick.y))) {
        hasLeft = true;
        props.onExit();
      }
      const next = nearbyStation(walker);
      if (nearby !== next) {
        nearby = next;
        props.onNearby(next);
      }
    }
    figure.root.enabled = deskWeight < 0.28;
    if (change === 'scene') room.aim(props.aim.yaw, props.aim.pitch);
    const { loaded: current, moving } = desk.update(dt, disks, selected, reduced);
    movingDisk = moving;
    // 동작 줄이기에서는 새 묶음의 같은 칸이 한 프레임 안에 바로 읽힐 수 있습니다.
    const currentId = disks[current]?.id;
    if (currentId !== loadedId) {
      loadedId = currentId;
      props.onLoaded(loadedId);
    }
    const h = Math.max(1, canvas.clientHeight - 2 * bleed);
    const view = resolveLabView(walker, canvas.clientWidth / h, look, deskWeight);
    if (!atDesk) walkYaw = view.yaw;
    lens.fov = widenFov(view.fov, canvas.clientHeight / h);
    const r = view.distance * Math.cos(view.pitch);
    camera.setPosition(
      view.x + r * Math.sin(view.yaw),
      view.y + view.distance * Math.sin(view.pitch),
      view.z + r * Math.cos(view.yaw),
    );
    camera.setEulerAngles((-view.pitch * 180) / Math.PI, (view.yaw * 180) / Math.PI, 0);
    bookMotion = book.update(
      dt,
      lens,
      canvas.clientWidth / h,
      props.reading,
      props.page,
      reduced,
      view.fov,
    );
    app.renderNextFrame = true;
  });
  app.start();
};
