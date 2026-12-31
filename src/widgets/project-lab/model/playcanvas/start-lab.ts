import { Color, Entity, SHADOW_VSM_16F, SHADOWUPDATE_THISFRAME } from 'playcanvas';

import { createRoomAvatar } from '@/entities/character/lib/playcanvas/room-avatar';
import { resolveDayTime } from '@/entities/scene/model/day-time';
import { INTERIOR_MAPS, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { loadTextures } from '@/entities/scene/model/playcanvas/load-room-files';
import type { Portrait } from '@/entities/scene/model/portrait';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import { isSteppingOut } from '@/entities/walker/model/doorway';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { ROOM_BACKGROUND } from '@/entities/walker/model/playcanvas/doorway-fade';
import {
  bindRoomControls,
  type RoomActions,
} from '@/entities/walker/model/playcanvas/room-controls';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { createBulbMaterial, createRoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';
import { createRoomSurface } from '@/entities/walker/model/playcanvas/room-surface';
import { createWalker, speedOf, stepWalker, toGround } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import {
  LAB_ENTRY,
  resolveLabView,
  stepMonitorFocus,
} from '@/widgets/project-lab/model/lab-camera';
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
import { isOnDesk, type LabTarget, pickLab } from '@/widgets/project-lab/model/playcanvas/lab-pick';
import { createLabRoom, LAB_LAMPS } from '@/widgets/project-lab/model/playcanvas/lab-room';

export type LabProps = LabScene & {
  openLabel: string;
  portrait?: Portrait;
  input: WalkInputSource;
  paused: boolean;
  /** 설정을 연 동안에는 걷지 않되, 고른 화질이 바로 보이게 계속 그립니다. */
  isSettingsOpen: boolean;
  onReady: (actions: RoomActions) => void;
  onNearby: (station: Station | null) => void;
  onPick: (target: LabTarget) => void;
  /** 모니터나 책상 바깥을 누르면 한 단계 물러납니다. */
  onLeave: () => void;
  /** 문간으로 걸어 나가면 부릅니다. */
  onExit: () => void;
  onLoaded: (id: string | undefined) => void;
};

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
  const lamps = createRoomLamps(LAB_LAMPS, levels => {
    const dim = night ? 0.28 : 0.68;
    book.setDeskBrightness(dim + (1 - dim) * levels[0]);
    app.renderNextFrame = true;
  });
  const painted = createRoomSurface(device, detail, lamps, night, night ? 0.34 : 0.19);
  const bulbs = createBulbMaterial(app.root, lamps);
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
  const room = createLabRoom(app, painted, maps, night, bulbs);
  const desk = createLabDesk(app, painted, bulbs);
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
  const { input } = getProps();
  const isCovered = () => {
    const { isSettingsOpen, paused } = getProps();
    return paused || isSettingsOpen || !visible();
  };
  const isAway = () => getProps().atDesk || isCovered();
  const stopKeys = input.listen(isAway);
  let nearby: Station | null = null;
  let hasLeft = false;
  let loadedId: string | undefined;
  let monitorFocus = 0;
  let movingDisk = false;
  let refreshScene = true;
  let refreshPaper = false;
  let settleWalk = 0;
  let bookMotion: 'lift' | 'turn' | 'idle' = 'idle';
  const book = createLabBook(app, desk.desktop, painted, () => {
    refreshPaper = true;
  });
  let walkYaw = 0;
  let last: LabProps | undefined;
  const controls = bindRoomControls({
    app,
    canvas,
    lens,
    input,
    signal,
    lamps,
    isCovered,
    props: room.props,
    limits: { pitch: LAB_ENTRY.pitch, maxYaw: 0.58, vertical: [0.025, 0.94], zoom: [0.5, 3.55] },
    mode: () => (getProps().atDesk ? 'desk' : 'walk'),
    pick: ray => pickLab(ray, getProps().atDesk, getProps().disks.length),
    onPick: target => getProps().onPick(target),
    onMiss: ray => {
      const { atDesk, onLeave } = getProps();
      if (atDesk && !isOnDesk(ray, loadedId !== undefined)) onLeave();
    },
  });
  followSceneQuality(app, canvas, signal, () => {
    refreshScene = true;
  });
  device.on('devicerestored', () => {
    refreshScene = true;
  });
  signal.addEventListener(
    'abort',
    () => {
      stopKeys();
    },
    { once: true },
  );
  app.once('postrender', () => getProps().onReady(controls.actions));
  const avatar = createRoomAvatar({
    app,
    canvas,
    camera,
    walker,
    signal,
    pace: LAB_PACE,
    fallbackMaterial: painted,
    invalidate: () => {
      refreshScene = true;
    },
  });
  app.on('update', (elapsed: number) => {
    const props = getProps();
    if (!visible() || (props.paused && !props.reading)) {
      refreshScene = true;
      return;
    }
    if (avatar.preview(props.portrait, props.reduced)) return;
    const dt = Math.min(0.05, elapsed);
    const { atDesk, disks, selected, reduced, bleed } = props;
    const change = labChange(last, props);
    const updateDrive =
      movingDisk ||
      last?.disks !== disks ||
      last?.selected !== selected ||
      last?.openLabel !== props.openLabel;
    last = props;
    const walking = !atDesk && !props.reading;
    const stick = input.readMove();
    // 걷기를 멈춘 뒤에만 팔다리가 제자리로 돌아오는 시간을 둡니다.
    if (walking && (stick.x || stick.y || speedOf(walker) > 0.02 || !walker.isGrounded))
      settleWalk = 0.45;
    const step = walking && settleWalk > 0;
    const moveCamera = controls.update(dt, reduced);
    const updateShadow =
      refreshScene ||
      change === 'scene' ||
      moveCamera ||
      step ||
      movingDisk ||
      bookMotion === 'lift';
    // 화면으로 다가가는 동안에는 시점만 바뀌어 이전 그림자를 그대로 씁니다.
    const movingToScreen = monitorFocus !== Number(atDesk && loadedId !== undefined);
    if (
      !updateShadow &&
      !movingToScreen &&
      !updateDrive &&
      !refreshPaper &&
      change === 'idle' &&
      bookMotion === 'idle'
    )
      return;
    if (updateShadow) sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
    const updateFigure = walking && (step || refreshScene || change === 'scene');
    refreshScene = false;
    refreshPaper = false;
    if (updateFigure) {
      settleWalk = Math.max(0, settleWalk - dt);
      stepWalker(
        walker,
        { isRunning: stick.isRunning, move: toGround(walkYaw, stick), jump: false },
        dt,
        LAB_GROUND,
        LAB_PACE,
      );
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
    avatar.pose(dt, reduced, controls.look.focus < 0.28);
    if (change === 'scene') room.aim(props.aim.yaw, props.aim.pitch);
    if (updateDrive) {
      const { loaded: current, moving } = desk.update(
        dt,
        disks,
        selected,
        reduced,
        props.openLabel,
      );
      movingDisk = moving;
      // 동작 줄이기에서는 새 묶음의 같은 칸이 한 프레임 안에 바로 읽힐 수 있습니다.
      const currentId = disks[current]?.id;
      if (currentId !== loadedId) {
        loadedId = currentId;
        props.onLoaded(loadedId);
      }
    }
    const h = Math.max(1, canvas.clientHeight - 2 * bleed);
    monitorFocus = stepMonitorFocus(monitorFocus, atDesk && loadedId !== undefined, dt, reduced);
    const view = resolveLabView(
      walker,
      canvas.clientWidth / h,
      controls.look,
      controls.look.focus,
      monitorFocus,
    );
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
