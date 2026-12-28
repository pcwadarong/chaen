import { MeshoptDecoder } from 'meshoptimizer/decoder';
import {
  AppBase,
  AppOptions,
  CameraComponentSystem,
  ContainerHandler,
  createGraphicsDevice,
  DEVICETYPE_WEBGL2,
  type GraphicsDevice,
  LightComponentSystem,
  meshoptInitialize,
  RenderComponentSystem,
  RenderHandler,
  RESOLUTION_AUTO,
  Vec3,
} from 'playcanvas';

import type { DayTime } from '@/entities/scene/model/day-time';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { resolveScenePixelRatio } from '@/entities/scene/model/scene-render-quality';
import { speedOf, toGround, type Walker } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { loadDetail } from '@/widgets/village/model/playcanvas/create-detail';
import { createVillage } from '@/widgets/village/model/playcanvas/create-village';
import { loadVillageExterior } from '@/widgets/village/model/playcanvas/load-village-exterior';
import { createObservatory } from '@/widgets/village/model/playcanvas/observatory';
import { createOfficeClock } from '@/widgets/village/model/playcanvas/office-clock';
import {
  createFollowCamera,
  dragCamera,
  lookWithKeys,
  stepCamera,
  zoomCamera,
} from '@/widgets/village/model/village-camera';
import { findEntrance } from '@/widgets/village/model/village-entrance';
import { footingAt } from '@/widgets/village/model/village-footing';
import { listenLook } from '@/widgets/village/model/village-look';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';
import { VILLAGE_MOODS } from '@/widgets/village/model/village-mood';
import { findRiver } from '@/widgets/village/model/village-river';
import { isLabelBehindBuilding } from '@/widgets/village/model/village-solids';
import type { VillageSound } from '@/widgets/village/model/village-sound';
import {
  createVillageWalker,
  stepInVillage,
  VILLAGE_PACE,
} from '@/widgets/village/model/village-walk';

/** 세로 화면은 좁아, 옆 건물이 보이도록 더 넓게 봅니다. */
const FOV = { landscape: 46, portrait: 56 } as const;
/** 이름표가 보이는 거리(m)입니다. 두 값 사이에서 옅어집니다. */
const LABEL_FADE = { end: 34, start: 26 } as const;
const LABEL_LIFT = 0.5;
/** 물에서 한 걸음과 뛰어내린 때의 물결이 퍼지는 거리(m)입니다. */
const RIPPLE = { landing: 1.5, step: 0.85 } as const;

/**
 * 떠날 때 서 있던 자리와 그 앞의 건물입니다. 다른 페이지에 다녀와도 거기서 이어 걷습니다.
 * 새로고침하면 광장에서 시작합니다.
 */
let left: { entrance: VillagePlaceId | null; walker: Walker } | undefined;

/** 이름표를 놓을 화면 자리(CSS 픽셀)와 진하기입니다. */
export type PlaceLabel = { opacity: number; x: number; y: number };

export type VillageProps = {
  /** 막대 뒤로 위와 아래에 각각 더 그린 높이입니다. */
  bleed: number;
  /** 방명록이 열리면 현재 위치와 카메라를 유지합니다. */
  isPaused: boolean;
  isReducedMotion: boolean;
};

type StartVillageParams = {
  canvas: HTMLCanvasElement;
  getProps: () => VillageProps;
  input: WalkInputSource;
  isVisible: () => boolean;
  /** 문 앞에 서거나 떠날 때 부릅니다. 떠나면 null입니다. */
  onEntrance: (id: VillagePlaceId | null) => void;
  /** 프레임마다 건물의 이름표 자리를 알립니다. */
  onLabel: (id: VillagePlaceId, label: PlaceLabel) => void;
  /** 처음 발을 뗐을 때 한 번 부릅니다. */
  onFirstStep: () => void;
  onReady: () => void;
  signal: AbortSignal;
  sound: VillageSound;
  time: DayTime;
};

/** 마을에 필요한 렌더링과 건물 모델 처리기만 등록합니다. */
const createApp = (canvas: HTMLCanvasElement, device: GraphicsDevice) => {
  const options = new AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem, LightComponentSystem];
  options.resourceHandlers = [ContainerHandler, RenderHandler];
  meshoptInitialize({ decoder: MeshoptDecoder });
  const app = new AppBase(canvas);
  app.init(options);
  // 외관을 못 받으면 재시도하는 동안 기다리지 않고 기본 도형을 씁니다.
  app.loader.disableRetry();
  app.setCanvasResolution(RESOLUTION_AUTO);
  app.autoRender = false;

  return app;
};

/**
 * 마을을 그리고 걷기 시작합니다. 화면에 보이지 않는 동안에는 걷지도 그리지도 않습니다.
 *
 * @throws 그래픽 장치를 못 만들면 오류를 냅니다. 떠나서 멈춘 경우에는 `signal.reason`입니다.
 */
export const startVillage = async ({
  canvas,
  getProps,
  input,
  isVisible,
  onEntrance,
  onFirstStep,
  onLabel,
  onReady,
  signal,
  sound,
  time,
}: StartVillageParams) => {
  const loadingDetail = loadDetail(signal);
  const device = await createGraphicsDevice(canvas, {
    alpha: false,
    antialias: true,
    deviceTypes: [DEVICETYPE_WEBGL2],
    stencil: false,
  });
  if (signal.aborted) {
    device.destroy();
    throw signal.reason;
  }

  const app = createApp(canvas, device);
  signal.addEventListener(
    'abort',
    () => {
      app.destroy();
      // 브라우저가 동시에 열어 두는 WebGL 수에 한도가 있어 바로 놓습니다.
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    },
    { once: true },
  );
  const [detail, exterior] = await Promise.all([loadingDetail, loadVillageExterior(app, signal)]);
  signal.throwIfAborted();

  let framedBleed: number | undefined;
  /** 캔버스 크기가 바뀌면 화소 배율을 다시 정하고 다음 프레임에 시야각도 맞춥니다. */
  const fitPixels = () => {
    framedBleed = undefined;
    device.maxPixelRatio = resolveScenePixelRatio(
      { height: canvas.clientHeight, width: canvas.clientWidth },
      window.devicePixelRatio,
    );
  };
  fitPixels();
  const { camera, figure, river, shadeFeet, sky } = createVillage(
    app,
    VILLAGE_MOODS[time],
    detail,
    exterior,
  );
  const updateClock = createOfficeClock(app.root);
  const updateObservatory = createObservatory(app.root);
  const walker = createVillageWalker(left?.walker);
  const start = { x: walker.x, z: walker.z };
  let entrance = left?.entrance ?? null;
  const follow = createFollowCamera(walker);
  const stopLook = listenLook(canvas, {
    onDrag: (deltaX, deltaY) => {
      if (!getProps().isPaused) dragCamera(follow, deltaX, deltaY, canvas.clientHeight);
    },
    onZoom: factor => {
      if (!getProps().isPaused) zoomCamera(follow, factor);
    },
  });
  const stopKeys = input.listen(() => getProps().isPaused);
  const resizeObserver = new ResizeObserver(fitPixels);
  resizeObserver.observe(canvas);
  signal.addEventListener(
    'abort',
    () => {
      // 한 번도 움직이지 않았으면 처음 온 사람으로 남깁니다.
      if (left || walker.x !== start.x || walker.z !== start.z) left = { entrance, walker };
      stopLook();
      stopKeys();
      resizeObserver.disconnect();
    },
    { once: true },
  );

  const anchors = VILLAGE_PLACES.map(({ floor, height, id, x, z }) => ({
    id,
    point: new Vec3(x, floor + height + LABEL_LIFT, z),
  }));
  const screen = new Vec3();
  let hasStepped = left !== undefined;
  // 이미 걸어 본 사람에게는 조작 안내를 다시 띄우지 않습니다.
  if (hasStepped) onFirstStep();
  // 다시 시작한 마을과 화면의 입장 안내가 어긋나지 않게 맞춥니다.
  onEntrance(entrance);
  /** 발을 디딘 횟수입니다. 다리가 가장 벌어져 앞발이 땅에 닿는 때마다 하나씩 늡니다. */
  const countSteps = () => Math.floor(walker.gait / Math.PI + 0.5);
  let steps = countSteps();
  sound.setCreekDistance(findRiver(walker).distance);

  /** 건물의 이름표를 화면 자리로 옮깁니다. */
  const placeLabels = () =>
    anchors.forEach(({ id, point }) => {
      camera.camera?.worldToScreen(point, screen);
      const away = Math.hypot(point.x - walker.x, point.z - walker.z);
      const near = (LABEL_FADE.end - away) / (LABEL_FADE.end - LABEL_FADE.start);
      // 다리를 건너면 갤러리의 입체 간판이 읽힙니다. 화면 위에 고정되는 이름표로 가리지 않습니다.
      const label = id === 'gallery' && exterior.placed.has(id) ? (away - 16) / 5 : 1;
      const visible = screen.z > 0 && !isLabelBehindBuilding(camera.getPosition(), point);
      const opacity = visible ? Math.max(0, Math.min(1, near, label)) : 0;
      onLabel(id, { opacity, x: screen.x, y: screen.y });
    });

  // PlayCanvas가 렌더링할 때 새 종횡비를 반영한 뒤 이름표를 옮깁니다.
  app.on('postrender', placeLabels);
  app.on('update', (delta: number) => {
    if (!isVisible()) return;
    updateClock();

    const { bleed, isPaused, isReducedMotion } = getProps();
    // 방명록이 열린 동안에도 기기를 돌리거나 브라우저 막대 높이가 바뀌면 한 번만 다시 그립니다.
    if (camera.camera && framedBleed !== bleed) {
      const { clientHeight, clientWidth } = canvas;
      const visibleHeight = Math.max(1, clientHeight - bleed * 2);
      const fov = clientWidth > visibleHeight ? FOV.landscape : FOV.portrait;
      camera.camera.fov = widenFov(fov, clientHeight / visibleHeight);
      framedBleed = bleed;
      app.renderNextFrame = true;
    }
    if (isPaused) {
      // 달리다가 방명록을 열어도 닫은 뒤에 관성으로 게시판을 지나치지 않게 합니다.
      walker.velocity.x = 0;
      walker.velocity.z = 0;
      walker.jumpWait = 0;
      return;
    }
    updateObservatory(delta, isReducedMotion);
    lookWithKeys(follow, input.readLook(), delta);
    const { isRunning, ...stick } = input.readMove();
    stepInVillage(
      walker,
      { isRunning, jump: input.takeJump(), move: toGround(follow.yaw, stick) },
      delta,
    );
    figure.pose(walker, delta, isReducedMotion);
    const { pitch, x, y, z } = stepCamera(follow, walker, delta, !isReducedMotion);
    camera.setPosition(x, y, z);
    camera.setEulerAngles((-pitch * 180) / Math.PI, (follow.yaw * 180) / Math.PI, 0);
    sky.setPosition(x, y, z);
    shadeFeet(walker);
    river.surround(walker, walker.wade);
    const isLanding = walker.landed === 0;
    const taken = countSteps();
    if (isLanding || taken !== steps) {
      const footing = footingAt(walker);
      if (isLanding) sound.land(footing);
      else sound.step(footing, speedOf(walker) > VILLAGE_PACE.walk.speed * 1.2);
      sound.setCreekDistance(findRiver(walker).distance);
      if (walker.wade > 0 && !isReducedMotion)
        river.ring(walker, isLanding ? RIPPLE.landing : RIPPLE.step);
    }
    steps = taken;
    if (!isReducedMotion) river.flow(delta);
    const nextEntrance = findEntrance(walker, entrance);
    if (nextEntrance !== entrance) {
      entrance = nextEntrance;
      onEntrance(entrance);
    }
    if (!hasStepped && speedOf(walker) > 1) {
      hasStepped = true;
      onFirstStep();
    }
    app.renderNextFrame = true;
  });
  app.once('postrender', onReady);
  void app.precompile();
  app.start();
};
