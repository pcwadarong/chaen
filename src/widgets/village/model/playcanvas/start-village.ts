import { SHADOWUPDATE_THISFRAME, StandardMaterial, TextureHandler } from 'playcanvas';

import { createAvatar } from '@/entities/character/lib/playcanvas/avatar';
import type { DayTime } from '@/entities/scene/model/day-time';
import { createPortraitCamera } from '@/entities/scene/model/playcanvas/portrait-camera';
import type { Portrait } from '@/entities/scene/model/portrait';
import { followSceneQuality } from '@/entities/scene/model/scene-quality';
import { listenLook } from '@/entities/walker/model/listen-look';
import { createRoomApp } from '@/entities/walker/model/playcanvas/create-room-app';
import { createOfficeClock } from '@/entities/walker/model/playcanvas/office-clock';
import { loadRoomDetail } from '@/entities/walker/model/playcanvas/room-detail';
import { speedOf, toGround } from '@/entities/walker/model/walk';
import type { WalkInputSource } from '@/entities/walker/model/walk-input';
import { loadModel } from '@/shared/lib/playcanvas/load-model';
import { createCampfire } from '@/widgets/village/model/playcanvas/create-campfire';
import { createVillage } from '@/widgets/village/model/playcanvas/create-village';
import { bindGuideSign } from '@/widgets/village/model/playcanvas/guide-sign';
import {
  loadVillageExterior,
  type VillageExterior,
} from '@/widgets/village/model/playcanvas/load-village-exterior';
import type { prepareVillageShapes } from '@/widgets/village/model/playcanvas/load-village-shapes';
import { createObservatory } from '@/widgets/village/model/playcanvas/observatory';
import { createSeasonFall } from '@/widgets/village/model/playcanvas/season-fall';
import { createVillageRamp } from '@/widgets/village/model/playcanvas/village-ramp';
import { createVillageView } from '@/widgets/village/model/playcanvas/village-view';
import {
  findArrivalSpot,
  lastVisit,
  rememberVisit,
  type VillageArrival,
} from '@/widgets/village/model/village-arrival';
import { type BenchAction, createBenchVisit } from '@/widgets/village/model/village-bench';
import {
  createFollowCamera,
  dragCamera,
  lookWithKeys,
  resolveVillageFrame,
  stepCamera,
  zoomCamera,
} from '@/widgets/village/model/village-camera';
import { findEntrance } from '@/widgets/village/model/village-entrance';
import { firstExterior } from '@/widgets/village/model/village-exteriors';
import { footingAt } from '@/widgets/village/model/village-footing';
import { nearGuide, shouldDepart } from '@/widgets/village/model/village-guide';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';
import { villageMood } from '@/widgets/village/model/village-mood';
import {
  hasOnboardingStep,
  RABBIT_GREETING,
  rememberOnboardingStep,
} from '@/widgets/village/model/village-onboarding';
import { findRiver } from '@/widgets/village/model/village-river';
import type { VillageSeason } from '@/widgets/village/model/village-season';
import type { VillageSound } from '@/widgets/village/model/village-sound';
import {
  createVillageWalker,
  stepInVillage,
  VILLAGE_PACE,
} from '@/widgets/village/model/village-walk';

/** 물에서 한 걸음과 뛰어내린 때의 물결이 퍼지는 거리(m)입니다. */
const RIPPLE = { landing: 1.5, step: 0.85 } as const;

/** 이미 옮긴 이동입니다. 마을을 다시 만들어도 걷던 자리에서 되돌아가지 않습니다. */
let handled: VillageArrival | null = null;

export type VillageProps = {
  /** 메뉴로 고른 자리입니다. 새 값이 오면 그 자리로 옮깁니다. */
  arrival: VillageArrival | null;
  portrait?: Portrait;
  /** 안내판에서 연 메뉴를 닫았는지입니다. */
  guideFinished: boolean;
  onReadGuide: () => void;
  /** 막대 뒤로 위와 아래에 각각 더 그린 높이입니다. */
  bleed: number;
  /** 다른 화면으로 가는 중입니다. 곧 사라질 마을을 준비하느라 이동을 늦추지 않습니다. */
  isLeaving: boolean;
  /** 방명록이 열리면 현재 위치와 카메라를 유지합니다. */
  isPaused: boolean;
  isReducedMotion: boolean;
};

type StartVillageParams = {
  canvas: HTMLCanvasElement;
  getProps: () => VillageProps;
  input: WalkInputSource;
  isVisible: () => boolean;
  /** 문이나 벤치 근처에서 할 수 있는 행동이 바뀌면 알립니다. */
  onEntrance: (id: VillagePlaceId | BenchAction | 'guide' | null) => void;
  onReady: () => void;
  prepared?: ReturnType<typeof prepareVillageShapes>;
  signal: AbortSignal;
  sound: VillageSound;
  time: DayTime;
  season: VillageSeason;
};

/** 이동을 멈춘 뒤 팔다리가 돌아오는 시간과, 숨쉬기와 돔만 움직일 때의 그림자 갱신 간격(초)입니다. */
const REST_AFTER = 0.8;
const AMBIENT_SHADOW_INTERVAL = 1 / 15;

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
  onReady,
  prepared,
  signal,
  sound,
  season,
  time,
}: StartVillageParams) => {
  /**
   * 오래 걸리는 준비 사이에 부릅니다. 그사이 누른 링크를 브라우저가 먼저 처리하게 하고, 다른 화면으로 가는 동안에는
   * 이어서 만들지 않습니다. 이동이 취소되면 멈춘 데서 다시 만듭니다.
   */
  const giveWay = async () => {
    do await new Promise(resolve => setTimeout(resolve, getProps().isLeaving ? 50 : 0));
    while (getProps().isLeaving && !signal.aborted);
    signal.throwIfAborted();
  };
  const loadingDetail = loadRoomDetail(signal);
  await giveWay();
  const app = await createRoomApp(canvas, signal);
  await giveWay();
  // 코르크 무늬가 외관 GLB에 포함되어 있어 마을에만 이미지 로더를 등록합니다.
  app.loader.addHandler('texture', new TextureHandler(app));

  let viewChanged = true;
  let placed = false;
  let shown = false;
  const mood = villageMood(time, season);
  const applyRamp = createVillageRamp(app.graphicsDevice, season, time);
  const avatar = createAvatar(app, VILLAGE_PACE, {
    /** 옷을 바꿔도 피부와 옷은 같은 약한 그늘색을 받습니다. */
    material: () => {
      const material = new StandardMaterial();
      applyRamp(material, 'avatar');
      return material;
    },
  });
  // 앱이 그래픽 장치를 반납하기 전에 캐릭터의 메시와 텍스처를 정리합니다.
  signal.addEventListener('abort', avatar.dispose, { once: true, capture: true });
  /** 늦게 도착한 장식과 옷은 동작 줄이기에서도 한 번 더 그립니다. */
  const refreshAvatar = () => {
    viewChanged = true;
  };
  const dressing = avatar.restore(refreshAvatar).then(refreshAvatar);
  const left = lastVisit;
  const { arrival } = getProps();
  const primary = firstExterior(arrival === handled ? undefined : arrival?.stop, left?.entrance);
  const loadingExterior = loadVillageExterior(app, primary, signal);
  let framedBleed: number | undefined;
  // 캔버스 크기가 바뀌면 다음 프레임에 시야각도 맞춥니다.
  followSceneQuality(app, canvas, signal, () => {
    framedBleed = undefined;
  });
  const { attachExterior, exterior, camera, makeBird, makeRabbit, river, shadeFeet, sky, sun } =
    await createVillage(
      app,
      mood,
      season,
      applyRamp,
      loadingDetail,
      loadingExterior,
      prepared,
      signal,
      giveWay,
    );
  await giveWay();
  // 옷과 신발까지 갖춘 첫 화면을 보여 주되, 요청이 멈춰도 마을을 계속 이용할 수 있게 합니다.
  if (!getProps().portrait) {
    let stopWaiting!: () => void;
    const deadline = new Promise<void>(resolve => {
      stopWaiting = resolve;
    });
    const timer = setTimeout(stopWaiting, 3000);
    signal.addEventListener('abort', stopWaiting, { once: true });
    try {
      await Promise.race([dressing, deadline]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', stopWaiting);
    }
    signal.throwIfAborted();
  }
  app.graphicsDevice.on('devicerestored', () => {
    viewChanged = true;
  });
  const updateFall = createSeasonFall(app, season, time);
  const campfire = createCampfire(app, camera, mood);
  let updateClock: ReturnType<typeof createOfficeClock> | undefined;
  let bird: ReturnType<typeof makeBird> | null = null;
  let observatory: ReturnType<typeof createObservatory> = null;
  let updateVisibility = createVillageView(river, campfire);
  /** 외관이 도착한 건물의 동작만 연결합니다. 멈춰 있는 화면도 그림자까지 한 번 갱신합니다. */
  const install = ({ id, model }: VillageExterior) => {
    if (signal.aborted || !model) return;
    attachExterior(id, model);
    if (id === 'office') updateClock = createOfficeClock(model);
    if (id === 'board') bird = makeBird();
    if (id === 'lab') observatory = createObservatory(model);
    updateVisibility = createVillageView(bird, observatory, river, campfire);
    viewChanged = true;
    sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
    app.renderNextFrame = true;
  };
  install(exterior);
  const walker = createVillageWalker(left?.walker);
  let rabbit: ReturnType<typeof makeRabbit> | undefined;
  let rabbitWaiting = false;
  let greeted = false;
  let greetingPending =
    !left && !getProps().arrival && !getProps().portrait && !hasOnboardingStep(RABBIT_GREETING);
  /** 캐릭터를 기다리는 사이 안내를 끝냈거나 다른 장소로 이동했다면 첫 인사를 다음 방문에 남깁니다. */
  const canGreet = () => {
    const { arrival, guideFinished } = getProps();
    return !arrival && !shouldDepart(walker, true, guideFinished);
  };
  /** 토끼를 받을 때까지 마을은 계속 움직이므로 도착한 순간에도 자리를 확인합니다. */
  const greet = async () => {
    if (!canGreet()) return;
    const model = await loadModel(app, '/models/guide-rabbit.v1.glb', signal).catch(() => null);
    if (!model || signal.aborted) return;
    if (!canGreet()) {
      model.destroy();
      return;
    }
    rabbit = makeRabbit(model);
    viewChanged = true;
  };
  let finished = false;
  const bench = createBenchVisit(walker);
  const portraitCamera = createPortraitCamera(app, canvas, camera, walker, sky, avatar.root);
  const start = { x: walker.x, z: walker.z };
  // 메뉴로 다른 건물을 골라 왔으면, 옮기기 전의 문을 알리지 않습니다.
  const isLeaving = !!getProps().arrival && getProps().arrival !== handled;
  let entrance = isLeaving ? null : (left?.entrance ?? null);
  let action: VillagePlaceId | BenchAction | 'guide' | null = entrance;
  const follow = createFollowCamera(walker);
  // 메뉴 이동과 실내 복귀는 각 문을 바라보던 방향을 유지합니다.
  if (!left) {
    const { pitch, yaw } = resolveVillageFrame(
      canvas.clientWidth,
      canvas.clientHeight,
      getProps().bleed,
    );
    follow.pitch = pitch;
    follow.yaw = yaw;
  }
  const stopLook = listenLook(canvas, {
    onDrag: (deltaX, deltaY) => {
      if (getProps().isPaused) return;
      viewChanged = true;
      dragCamera(follow, deltaX, deltaY, canvas.clientHeight);
    },
    onZoom: factor => {
      if (getProps().isPaused) return;
      viewChanged = true;
      zoomCamera(follow, factor);
    },
  });
  const stopKeys = input.listen(() => getProps().isPaused);
  signal.addEventListener(
    'abort',
    () => {
      bench.reset();
      // 한 번도 움직이지 않았으면 처음 온 사람으로 남깁니다.
      if (left || walker.x !== start.x || walker.z !== start.z) rememberVisit({ entrance, walker });
      stopLook();
      stopKeys();
    },
    { once: true },
  );

  bindGuideSign(
    canvas,
    camera.camera!,
    signal,
    () => !getProps().isPaused && nearGuide(walker),
    () => getProps().onReadGuide(),
  );
  // 다시 시작한 마을과 화면의 입장 안내가 어긋나지 않게 맞춥니다.
  onEntrance(entrance);
  /** 발을 디딘 횟수입니다. 다리가 가장 벌어져 앞발이 땅에 닿는 때마다 하나씩 늡니다. */
  const countSteps = () => Math.floor(walker.gait / Math.PI + 0.5);
  let steps = countSteps();
  let rested = REST_AFTER;
  let lastReduced: boolean | undefined;
  let shadowAge = 0;
  /** 메뉴에서 새 자리를 골랐으면 그 자리로 옮겨, 카메라도 등 뒤에 다시 둡니다. */
  const arrive = () => {
    const { arrival } = getProps();
    if (!arrival || arrival === handled) return;
    handled = arrival;
    bench.reset();
    viewChanged = true;
    Object.assign(walker, createVillageWalker(findArrivalSpot(arrival.stop)));
    Object.assign(follow, createFollowCamera(walker));
    // 광장 중앙에서는 다리 너머 갤러리의 반원창까지 담습니다.
    if (arrival.stop === 'plaza') follow.pitch = 0.05;
    steps = countSteps();
    sound.setCreekDistance(findRiver(walker).distance);
  };
  sound.setCreekDistance(findRiver(walker).distance);

  app.on('update', (delta: number) => {
    if (!isVisible()) return;
    // 가장 무거운 첫 프레임도 미룹니다. 이미 보이는 마을은 다음 화면이 늦게 와도 얼어붙지 않게 계속 움직입니다.
    if (!shown && getProps().isLeaving) {
      app.renderNextFrame = false;
      return;
    }
    const clockChanged = updateClock?.();
    arrive();
    const { bleed, isPaused, isReducedMotion, portrait, guideFinished } = getProps();
    if (portrait) bench.reset();
    if (portraitCamera(portrait)) {
      updateFall?.(0, true);
      if (portrait?.live) {
        avatar.preview(portrait.live, walker, camera, isReducedMotion);
      }
      if (app.renderNextFrame) {
        updateVisibility(camera.camera!.camera);
        shadeFeet(avatar.root.enabled ? walker : undefined);
        sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
      }
      viewChanged = true;
      return;
    }

    // 방명록이 열린 동안에도 기기를 돌리거나 브라우저 막대 높이가 바뀌면 한 번만 다시 그립니다.
    if (camera.camera && framedBleed !== bleed) {
      // 렌더 단계까지 기다리면 시야 판정에 회전 전 화면 비율이 쓰입니다.
      app.updateCanvasSize();
      const { clientHeight, clientWidth } = canvas;
      camera.camera.fov = resolveVillageFrame(clientWidth, clientHeight, bleed).fov;
      // 일시 정지 중에는 아래의 카메라 이동을 건너뛰므로 고정된 카메라로 배경만 맞춥니다.
      if (isPaused) {
        updateVisibility(camera.camera.camera);
        river.surround(walker, walker.wade);
        sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
      }
      framedBleed = bleed;
      viewChanged = true;
      app.renderNextFrame = true;
    }
    if (isPaused && placed) {
      // 메뉴를 띄운 채 동작 줄이기를 켜도 마지막 프레임에 눈이나 꽃잎을 남기지 않습니다.
      if (isReducedMotion && updateFall?.(0, true)) app.renderNextFrame = true;
      // 달리다가 방명록을 열어도 닫은 뒤에 관성으로 게시판을 지나치지 않게 합니다.
      walker.velocity.x = 0;
      walker.velocity.z = 0;
      walker.jumpWait = 0;
      // 메뉴를 연 사이 첫 착장이 오면 정지한 자세와 그림자만 갱신합니다.
      if (
        viewChanged &&
        !avatar.root.enabled &&
        avatar.walk(walker, 0, isReducedMotion, bench.pose)
      ) {
        shadeFeet(walker);
        sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
        app.renderNextFrame = true;
      }
      return;
    }
    if (finished !== guideFinished) {
      finished = guideFinished;
      viewChanged = true;
    }
    const look = input.readLook();
    const stick = input.readMove();
    const jump = input.takeJump();
    const moving = stick.x !== 0 || stick.y !== 0 || jump;
    const updateView =
      viewChanged ||
      bench.transitioning ||
      moving ||
      rested < REST_AFTER ||
      look.turn !== 0 ||
      look.zoom !== 0;
    const changedMotion = lastReduced !== isReducedMotion;
    lastReduced = isReducedMotion;
    if (!updateView && !changedMotion && !clockChanged && isReducedMotion) return;

    if (updateView) {
      lookWithKeys(follow, look, delta);
      const move = toGround(follow.yaw, stick);
      if (!bench.step(move, jump, delta, isReducedMotion)) {
        stepInVillage(
          walker,
          { isRunning: stick.isRunning, jump, move },
          delta,
          rabbitWaiting && !finished,
        );
      }
      rested = moving || !walker.isGrounded || speedOf(walker) > 0.01 ? 0 : rested + delta;
      const { pitch, x, y, z, isSettled } = stepCamera(follow, walker, delta, !isReducedMotion);
      viewChanged = !isSettled;
      camera.setPosition(x, y, z);
      camera.setEulerAngles((-pitch * 180) / Math.PI, (follow.yaw * 180) / Math.PI, 0);
      updateVisibility(camera.camera!.camera);
      sky.setPosition(x, y, z);
      river.surround(walker, walker.wade);
    } else {
      // 손으로 둘러본 뒤 자동 회전이 다시 시작될 때까지의 시간은 쉬는 중에도 흐릅니다.
      follow.idle += delta;
    }
    const ready = avatar.walk(walker, delta, isReducedMotion, bench.pose);
    // 보이지 않는 동안의 이동이나 첫 화면 준비 시간으로 첫 인사를 소모하지 않습니다.
    if (greetingPending && ready && !portrait) {
      greetingPending = false;
      void greet();
    }
    if (rabbit) {
      const pose = rabbit(delta, shouldDepart(walker, ready, finished), isReducedMotion);
      rabbitWaiting = !!pose?.waiting;
      if (!pose) {
        rabbit = undefined;
        shadowAge = AMBIENT_SHADOW_INTERVAL;
      } else if (pose.visible && !greeted) {
        // 메뉴 뒤에서 모델만 받은 경우는 빼고, 화면에 첫 자세를 그릴 때 인사를 기록합니다.
        greeted = true;
        rememberOnboardingStep(RABBIT_GREETING);
      }
    }
    updateFall?.(delta, isReducedMotion);
    campfire.update(delta, isReducedMotion);
    observatory?.update(delta, isReducedMotion);
    bird?.update(delta, isReducedMotion, time === 'evening', sound.birdLevel);
    if (updateView) shadeFeet(walker, !ready);
    placed = true;
    if (!isReducedMotion) river.flow(delta);
    // 이동·시점 변경은 즉시 반영합니다. 정지 중 물결은 그림자를 드리우지 않습니다.
    shadowAge += delta;
    if (updateView || changedMotion || clockChanged || shadowAge >= AMBIENT_SHADOW_INTERVAL) {
      sun.light!.shadowUpdateMode = SHADOWUPDATE_THISFRAME;
      shadowAge = 0;
    }
    app.renderNextFrame = true;
    if (!updateView) return;

    const isLanding = walker.landed === 0;
    const taken = countSteps();
    if (isLanding || taken !== steps) {
      const footing = footingAt(walker);
      if (isLanding) sound.land(footing);
      else sound.step(footing, speedOf(walker) > VILLAGE_PACE.jog.speed * 1.2);
      sound.setCreekDistance(findRiver(walker).distance);
      if (walker.wade > 0 && !isReducedMotion)
        river.ring(walker, isLanding ? RIPPLE.landing : RIPPLE.step);
    }
    steps = taken;
    entrance = findEntrance(walker, entrance);
    const nextAction = entrance ?? (nearGuide(walker) ? 'guide' : ready ? bench.action() : null);
    if (nextAction !== action) {
      action = nextAction;
      onEntrance(action);
    }
  });
  app.once('postrender', () => {
    shown = true;
    onReady();
    // 첫 프레임을 표시하고 나서 먼 건물을 받습니다. 마을을 떠나면 남은 요청도 함께 취소합니다.
    requestAnimationFrame(() => {
      if (signal.aborted) return;
      for (const { id } of VILLAGE_PLACES) {
        if (id === primary) continue;
        void loadVillageExterior(app, id, signal).then(install, () => {
          // 이탈 시에만 로더가 거절됩니다. 파일 누락은 기본 도형을 유지합니다.
        });
      }
    });
  });
  // 첫 화면에서 보일 때만 꽃잎과 눈의 셰이더도 함께 준비합니다.
  const initial = getProps();
  updateFall?.(0, initial.isReducedMotion || !!initial.portrait);
  await giveWay();
  void app.precompile();
  app.start();
};
