import {
  BoundingBox,
  Color,
  Entity,
  Quat,
  SHADOW_VSM_16F,
  SHADOWUPDATE_THISFRAME,
  Vec3,
} from 'playcanvas';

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
import { bindLeafSway } from '@/entities/walker/model/playcanvas/leaf-sway';
import { createOfficeClock } from '@/entities/walker/model/playcanvas/office-clock';
import {
  bindRoomControls,
  type RoomActions,
} from '@/entities/walker/model/playcanvas/room-controls';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { createBulbMaterial, createRoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';
import { createSlide, type RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import { deskBatch, mountPart } from '@/entities/walker/model/playcanvas/room-parts';
import { addRoomPlant } from '@/entities/walker/model/playcanvas/room-plant';
import { createRoomSurface } from '@/entities/walker/model/playcanvas/room-surface';
import { createWalker, speedOf, stepWalker, toGround } from '@/entities/walker/model/walk';
import { WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import {
  callLight,
  DOCUMENT_DRAWER,
  nearbyStation,
  notePlace,
  OFFICE_DOORWAY,
  OFFICE_ENTRY,
  OFFICE_GROUND,
  OFFICE_PACE,
  OFFICE_PROPS,
  type OfficeStation,
  officeView,
  PRINTER_CALL,
  printerFrame,
  type PrinterState,
  stepDrawer,
  stepLift,
} from '@/widgets/office/model/office';
import { officeFloor } from '@/widgets/office/model/playcanvas/office-floor';
import { addOfficeFurniture } from '@/widgets/office/model/playcanvas/office-furniture';
import type { OfficeNote } from '@/widgets/office/model/playcanvas/office-note';
import { addOfficeProps, OFFICE_LAMPS } from '@/widgets/office/model/playcanvas/office-props';
import { addOfficeWalls } from '@/widgets/office/model/playcanvas/office-walls';

export type OfficeProps = {
  portrait?: Portrait;
  input: WalkInputSource;
  isLeaving: boolean;
  isSettingsOpen: boolean;
  station: OfficeStation | null;
  print: PrinterState;
  /** 프린터가 종이에 인쇄할 글입니다. */
  note: OfficeNote;
  bleed: number;
  reduced: boolean;
  /** 문간으로 걸어 나갈 때 한 번만 부릅니다. */
  onExit: () => void;
  onReady: (actions: RoomActions) => void;
  onFirstStep: () => void;
  /** 들어온 뒤 프린터의 불이 깜빡이기 시작할 때 한 번 부릅니다. */
  onCall: () => void;
  onNearby: (id: OfficeStation | null) => void;
  onPick: (id: OfficeStation) => void;
  /** 들어 올린 종이 바깥을 누르면 부릅니다. */
  onPutBack: () => void;
};
const { resume, printer } = OFFICE_PROPS;
const interactive: [OfficeStation, BoundingBox][] = [
  [
    'resume',
    new BoundingBox(new Vec3(...resume.at(0, 0.2, 0)), new Vec3(...resume.size(0.73, 0.23, 0.47))),
  ],
  [
    'printer',
    new BoundingBox(
      new Vec3(...printer.at(0, 0.27, 0.07)),
      new Vec3(...printer.size(0.49, 0.28, 0.5)),
    ),
  ],
  [
    'documents',
    new BoundingBox(
      new Vec3(DOCUMENT_DRAWER.x, DOCUMENT_DRAWER.y + 0.04, -0.93),
      new Vec3(0.29, 0.17, 0.21),
    ),
  ],
];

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
  const root = new Entity('office', app);
  app.root.addChild(root);
  const bindHalos = officeFloor(app, root, maps, night);
  const lamps = createRoomLamps(OFFICE_LAMPS, () => {
    app.renderNextFrame = true;
  });
  bindHalos(lamps.levels);
  const painted = createRoomSurface(device, detail, maps.weave, lamps, night, night ? 0.32 : 0.135);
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

  addOfficeWalls(app, root, painted, maps.backdrop);
  const furniture = deskBatch();
  const drawer = deskBatch();
  const documents = deskBatch();
  addOfficeFurniture(furniture, drawer, documents);
  const tray = drawer.build(device);
  const trayNode = mountPart(app, root, 'paper-drawer', tray, painted);
  const documentNode = mountPart(app, root, 'document-drawer', documents.build(device), painted);
  documentNode.setLocalPosition(0, 0, DOCUMENT_DRAWER.ajar);
  const actions: RoomProp[] = [
    {
      name: 'drawer',
      bounds: tray.aabb.clone(),
      ...createSlide(trayNode, [0, 0, -0.161]),
    },
    ...bindLeafSway(
      painted,
      [
        addRoomPlant(furniture, [-3.68, 0, 0.815], { scale: 0.836, compact: true }),
        addRoomPlant(furniture, [2.93, 2.179, -1.826], {
          shelfAngle: 180,
          compact: true,
        }),
      ],
      true,
    ),
  ];
  const props = addOfficeProps(
    app,
    root,
    furniture,
    painted,
    createBulbMaterial(root, lamps),
    night ? 0.5 : undefined,
  );
  actions.push(props.toy);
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
  let walkYaw = 0;
  let last: OfficeProps | undefined;
  let start = 0;
  let printing = false;
  let calledFor = 0;
  let hasPrinted = false;
  let fed = 0;
  let lift = 0;
  let drawerOffset = DOCUMENT_DRAWER.ajar;
  const held = new Vec3();
  const facing = new Quat();
  const controls = bindRoomControls({
    app,
    canvas,
    lens,
    input,
    signal,
    lamps,
    isCovered,
    props: actions,
    limits: { pitch: WALK_CAMERA.pitch, maxYaw: 0.42, vertical: [0.06, 0.89], zoom: [0.55, 2.88] },
    // 서랍은 창이 앞에 뜨므로 시점을 옮기지 않고 그 자리에서 열립니다.
    mode: () => {
      const { station } = getProps();

      return station && station !== 'documents' ? 'station' : 'walk';
    },
    pick: ray =>
      getProps().station ? undefined : interactive.find(([, box]) => box.intersectsRay(ray))?.[0],
    onPick: target => getProps().onPick(target),
    onMiss: ray => {
      const { station, print, onPutBack } = getProps();
      if (station === 'printer' && print === 'ready' && !props.isOnPaper(ray)) onPutBack();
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
    pace: OFFICE_PACE,
    invalidate: () => {
      refreshScene = true;
    },
  });
  app.on('update', (elapsed: number) => {
    const scene = getProps();
    const { station, print, reduced, bleed, isSettingsOpen, isLeaving } = scene;
    if (hasLeft || isLeaving || !visible() || station === 'resume') {
      refreshScene = true;
      return;
    }
    if (avatar.preview(scene.portrait, scene.reduced)) return;
    // 설정 창을 닫은 뒤 남은 속도로 문간까지 미끄러지지 않게 합니다.
    if (isSettingsOpen && !last?.isSettingsOpen) {
      input.release();
      walker.velocity.x = 0;
      walker.velocity.z = 0;
    }
    const canWalk = !station && !isSettingsOpen;
    const dt = Math.min(0.05, elapsed);
    // 시계와 프린터는 방의 시점이나 햇빛 그림자를 바꾸지 않습니다.
    if (tick()) app.renderNextFrame = true;
    if (printing || last?.print !== print || last?.reduced !== reduced) {
      const now = performance.now();
      if (last?.print !== print) start = now;
      if (print === 'printing')
        props.write(scene.note, () => {
          app.renderNextFrame = true;
        });
      const frame = printerFrame(print, now - start, reduced);
      printing = frame.active;
      // 물러난 뒤에도 뽑은 종이는 배출구에 남아 있습니다.
      if (print !== 'idle') fed = frame.progress;
      if (props.update(fed, frame.led)) app.renderNextFrame = true;
    }
    // 한 번 뽑아 본 뒤에는 더 부르지 않습니다.
    if (print !== 'idle') hasPrinted = true;
    if (!hasPrinted) {
      const before = calledFor;
      calledFor = Math.min(PRINTER_CALL.end, calledFor + dt * 1000);
      const [first] = PRINTER_CALL.beats;
      if (before < first && calledFor >= first) scene.onCall();
      // 동작 줄이기에서는 깜빡이지 않고 바로 켭니다.
      if (props.update(fed, callLight(reduced ? PRINTER_CALL.end : calledFor)))
        app.renderNextFrame = true;
    }
    const stick = input.readMove();
    const walking = Boolean(stick.x || stick.y);
    if (canWalk && walking && !hasWalked) {
      hasWalked = true;
      scene.onFirstStep();
    }
    if (canWalk && (walking || speedOf(walker) > 0.02 || !walker.isGrounded)) settleWalk = 0.45;
    const step = canWalk && settleWalk > 0;
    const cameraMoving = controls.update(dt, reduced);
    const nextLift = stepLift(lift, print === 'ready', dt, reduced);
    const isLifting = nextLift !== lift;
    lift = nextLift;
    const nextOffset = stepDrawer(
      drawerOffset,
      station === 'documents' ? DOCUMENT_DRAWER.open : DOCUMENT_DRAWER.ajar,
      dt,
      reduced,
    );
    const isSliding = nextOffset !== drawerOffset;
    if (isSliding) {
      drawerOffset = nextOffset;
      documentNode.setLocalPosition(0, 0, drawerOffset);
    }
    const change =
      refreshScene ||
      isLifting ||
      isSliding ||
      step ||
      cameraMoving ||
      last?.station !== station ||
      last?.bleed !== bleed;
    last = scene;
    if (!change) return;
    sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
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
    refreshScene = false;
    avatar.pose(dt, reduced, controls.look.focus < 0.24);
    const height = Math.max(1, canvas.clientHeight - 2 * bleed);
    const aspect = Math.max(0.31, canvas.clientWidth / height);
    const view = officeView(walker, aspect, controls.look, controls.look.focus);
    camera.setPosition(view.x, view.y, view.z);
    camera.setEulerAngles((-view.pitch * 180) / Math.PI, (view.yaw * 180) / Math.PI, 0);
    walkYaw = view.yaw;
    if (lift || isLifting) {
      // 다가가는 중에도 종이가 흔들리지 않게, 다 다가간 뒤의 시점 앞에 둡니다.
      const close = officeView(walker, aspect, controls.look, 1);
      const { distance: away, drop } = notePlace(aspect, close.fov);
      // 화면에서 내리려면 기울어진 시점의 아래쪽으로 옮겨야 합니다.
      const flat = Math.cos(close.pitch) * away + Math.sin(close.pitch) * drop;
      facing.setFromEulerAngles((-close.pitch * 180) / Math.PI, (close.yaw * 180) / Math.PI, 0);
      held.set(
        close.x - flat * Math.sin(close.yaw),
        close.y - away * Math.sin(close.pitch) - drop * Math.cos(close.pitch),
        close.z - flat * Math.cos(close.yaw),
      );
      props.hold(lift, held, facing);
    }
    lens.fov = widenFov(view.fov, canvas.clientHeight / height);
    app.renderNextFrame = true;
  });
  app.start();
};
