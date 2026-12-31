import { lampBrightness, stepLampPhase } from '@/entities/scene/model/lamp-fade';
import type { Portrait } from '@/entities/scene/model/portrait';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import {
  dragRadians,
  KEY_TURN_SPEED,
  KEY_ZOOM_SPEED,
  wheelFactor,
  zoomKey,
} from '@/entities/walker/model/camera-input';
import type { Spot } from '@/entities/walker/model/walk';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { createTapTracker } from '@/shared/lib/dom/tap';
import type { MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { createSwipeTracker } from '@/widgets/gallery-room/model/resolve-swipe-step';
import { placeInSlot } from '@/widgets/gallery-room/model/room-frame-data';
import {
  clampYaw,
  clampZoom,
  resistYaw,
  resolveCutDistance,
  resolveFigureDistance,
  resolveFocusDistance,
  resolveFollowTarget,
  resolveFrame,
  resolveOverviewDistance,
  resolveRoomWalkZoom,
  type RoomWork,
} from '@/widgets/gallery-room/model/room-layout';
import { type PickTarget, pickTarget } from '@/widgets/gallery-room/model/room-picking';
import type { RoomLamp, RoomSlot, RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import {
  type CameraPose,
  createView,
  isSettled,
  moveView,
  type Point,
  projectPoint,
  resolvePose,
  resolveRay,
} from '@/widgets/gallery-room/model/room-view';

/** 방의 셰이더가 읽는, 천천히 바뀌는 값입니다. */
export type RoomEffects = {
  /** 장식이 얼마나 나타났는지입니다. 늦게 도착해 갑자기 튀어나오지 않게 합니다. */
  appear: number;
  /** 작품에 방의 빛을 얼마나 입힐지입니다. 가까이 보면 0이 되어 원래 색으로 보입니다. */
  artLight: number;
  /** 카메라에서 이 거리까지는 방을 뺀 나머지를 그리지 않습니다. */
  cut: number;
  lamps: Record<RoomLamp, number>;
  /** 캐릭터가 얼마나 보이는지입니다. 작품 앞에서는 그림을 가리지 않게 사라집니다. */
  walker: number;
};

export type RoomControlsProps = {
  portrait?: Portrait;
  activeIndex: number;
  /** 브라우저 막대 뒤를 채우려고 캔버스의 위와 아래에 더 그린 높이입니다. */
  bleed: number;
  isFigureFocused: boolean;
  /** 감상 화면이 열려 있으면 걷지 않습니다. */
  isPaused: boolean;
  lamps: Readonly<Record<RoomLamp, boolean>>;
  onLeave: () => void;
  onMove: (step: -1 | 1) => void;
  onSelect: (index: number) => void;
  onSelectFigure: () => void;
  onToggleLamp: (lamp: RoomLamp) => void;
  reducedMotion: boolean;
  /** 걸린 작품의 자리가 앞에 오고, 빈 자리가 뒤따릅니다. */
  slots: readonly RoomSlot[];
  spec: RoomSpec;
  works: readonly RoomWork[];
};

/** 조작이 방에서 읽고 고치는 것입니다. 엔진의 타입은 없습니다. */
type ControlledRoom = {
  effects: RoomEffects;
  hasSurface: (slotId: string) => boolean;
  lampLevel: number;
  pickTargets: readonly PickTarget[];
};

type RoomControlsParams = {
  element: HTMLCanvasElement;
  getProps: () => RoomControlsProps;
  /** 멈춰 있던 방을 다시 그려야 할 때 부릅니다. */
  invalidate: () => void;
  room: ControlledRoom;
  /** 카메라가 따라갈 사람입니다. */
  walker: Spot;
};

/** 손을 따라 움직일 때는 바짝 붙고, 작품을 오갈 때는 천천히 출발해 천천히 멈춥니다. */
const FOLLOW_RATE = 16;
/** 세로 화면에서는 옆으로 달릴 때 얼굴까지 들어오도록 위치를 더 빨리 따라갑니다. */
const PORTRAIT_FOLLOW_RATE = 20;
const TRAVEL_RATE = 6.2;
const EFFECT_DAMPING = 5;
const LAMPS: readonly RoomLamp[] = ['stand', 'shelf'];
const OVERVIEW_ART_LIGHT = 0.62;
const TOUCH_OFFSETS = [
  [0, 0],
  [-12, 0],
  [12, 0],
  [0, -12],
  [0, 12],
];
/** 눈높이부터 내려다보기까지 돌립니다. 바닥 아래나 열린 방의 뒷면으로 넘어가지 않습니다. */
const PITCH = { min: 0.04, max: 1.15 } as const;
/** 트랙패드의 관성 스크롤을 같은 축소 동작으로 묶는 시간입니다. */
const WHEEL_GAP_MS = 180;
const FIGURE_YAW_PER_PIXEL = 0.008;
const FIGURE_YAW_STEP = Math.PI / 18;
/** 피규어 앞에 서서, 그보다 가까이 있는 것을 걷어냅니다. */
const FIGURE_CLEARANCE = 0.3;
const FIGURE_LOOK_HEIGHT = 0.52;
const AROUND_KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
/** 액자 안의 종이가 벽에서 나온 거리입니다. */
const PAPER_DEPTH = 0.018;

/**
 * 방의 카메라와 손 조작입니다. 엔진을 모르고, 카메라의 자리와 방의 값만 계산합니다.
 *
 * @returns 한 프레임을 진행하는 `step`, 액자의 화면 자리를 재는 `measureFrame`, 듣던 입력을 놓는 `destroy`입니다.
 */
export const createRoomControls = ({
  element,
  getProps,
  invalidate,
  room,
  walker,
}: RoomControlsParams) => {
  const { spec } = getProps();
  const goal = createView(spec.camera.home, spec.camera.pitch);
  const now = createView(spec.camera.home, spec.camera.pitch);
  const velocity = createView([0, 0, 0], 0);
  const state = {
    /** 피규어를 둘러본 각도입니다. 떠나면 잊습니다. */
    figureYaw: 0,
    /** 액자 정면 구도에 대한 배율입니다. 방 전체의 확대와 따로 기억합니다. */
    frameZoom: 1,
    /** 첫걸음에 한 번만 당깁니다. 먼저 배율을 고른 사람은 그 거리를 유지합니다. */
    zoomMode: 'entry' as 'entry' | 'walk' | 'manual',
    isMoving: false,
    isPlaced: false,
    /** 작품을 오갈 때는 시점 전체를, 첫걸음에는 거리만 천천히 바꿉니다. */
    transition: null as 'subject' | 'walkZoom' | null,
    /** 마지막으로 맞춘 대상입니다. 대상이나 화면 비율이 바뀌면 목표를 다시 잡습니다. */
    subject: '',
    /** 방에서 고른 각도와 배율은 작품을 보고 돌아와도 유지합니다. */
    pitch: spec.camera.pitch,
    yaw: 0,
    zoom: 1,
  };
  const swipeTracker = createSwipeTracker();
  const pointers = new Map<string | number, { x: number; y: number }>();
  const tap = createTapTracker();
  let firstPinchMove = false;
  let lastWheelAt = -Infinity;
  /** 두 번째 손가락이 닿은 순간부터 간격 변화를 잽니다. */
  const measureGap = () => {
    const [first, second] = pointers.values();
    return Math.hypot(first.x - second.x, first.y - second.y);
  };

  /** 막대에 가리지 않는 높이입니다. 구도는 캔버스가 아니라 이 높이에 맞춥니다. */
  const resolveVisibleHeight = () => Math.max(element.clientHeight - 2 * getProps().bleed, 1);
  const resolveAspect = () => element.clientWidth / resolveVisibleHeight();
  /** 캔버스 전체를 그리는 렌즈입니다. */
  const lens = () => ({
    aspect: element.clientWidth / Math.max(element.clientHeight, 1),
    fov: widenFov(spec.camera.fov, element.clientHeight / resolveVisibleHeight()),
  });

  /** 누를 수 있는 액자입니다. 번호는 `slots`의 차례입니다. */
  const listArts = (): PickTarget[] => {
    const { slots, works } = getProps();

    return slots.flatMap((slot, index) => {
      if (slot.surface && !room.hasSurface(slot.id)) return [];

      const { offsetY, opening } = resolveFrame(slot, works[index]?.item.aspect);
      const { right, up } = resolvePose({
        distance: 0,
        pitch: slot.pitch ?? 0,
        target: { x: 0, y: 0, z: 0 },
        yaw: slot.rotationY,
      });
      const scale = ([x, y, z]: Point, length: number): Point => [
        x * length,
        y * length,
        z * length,
      ];

      return [
        {
          center: slot.surface ? slot.position : placeInSlot(slot, [0, offsetY, PAPER_DEPTH]),
          index,
          kind: 'art' as const,
          shape: 'quad' as const,
          toRight: scale(right, opening.width / 2),
          toTop: scale(up, opening.height / 2),
        },
      ];
    });
  };

  /** 보는 대상이 바뀌었으면 목표 시점을 다시 잡습니다. */
  const aim = () => {
    const { activeIndex, isFigureFocused, slots, works } = getProps();
    const aspect = resolveAspect();
    const slot = slots.at(activeIndex < 0 ? slots.length : activeIndex);
    const figure = isFigureFocused ? spec.figure : undefined;
    const subject = `${slot?.id ?? (figure ? 'figure' : 'overview')}:${aspect}`;
    if (subject === state.subject) return;

    state.subject = subject;
    state.frameZoom = 1;
    state.transition = 'subject';
    if (slot) {
      const frame = resolveFrame(slot, works[activeIndex]?.item.aspect);
      const [x, y, z] = frame.position;
      Object.assign(goal, {
        distance: resolveFocusDistance(spec.camera, frame, aspect),
        pitch: slot.pitch ?? 0,
        target: { x, y, z },
        yaw: slot.rotationY,
      });
    } else if (figure) {
      const [x, y, z] = figure.position;
      state.figureYaw = 0;
      Object.assign(goal, {
        distance: resolveFigureDistance(spec.camera, figure, aspect),
        pitch: figure.pitch,
        target: { x, y: y + figure.height * FIGURE_LOOK_HEIGHT, z },
        yaw: figure.rotationY,
      });
    } else {
      const zoom =
        state.zoomMode === 'manual'
          ? state.zoom
          : resolveRoomWalkZoom(spec, aspect, state.zoomMode === 'walk');
      state.zoom = clampZoom(spec, aspect, zoom);
      Object.assign(goal, {
        distance: resolveOverviewDistance(spec, aspect, state.zoom),
        pitch: state.pitch,
        yaw: clampYaw(state.yaw, spec.camera.maxYaw),
      });
    }
  };

  const phases = { stand: 1, shelf: 1 };
  /** 끝 밝기에 정확히 닿을 때까지 반사를 다시 찍지 않습니다. 시간대별 밝기는 곡선에 한 번만 곱합니다. */
  const stepLamps = (delta: number) => {
    const { lamps, reducedMotion } = getProps();
    let fading = false;
    let lampsChanged = !state.isPlaced;
    for (const id of LAMPS) {
      const phase = stepLampPhase(phases[id], lamps[id], delta, reducedMotion);
      phases[id] = phase;
      const level = room.lampLevel * lampBrightness(phase);
      if (level !== room.effects.lamps[id]) lampsChanged = true;
      room.effects.lamps[id] = level;
      if (phase !== Number(lamps[id])) fading = true;
    }
    return { fading, lampsChanged };
  };

  /** 걷어내기, 작품의 빛, 장식을 목표로 한 걸음 옮기고 남은 차이를 돌려줍니다. */
  const stepEffects = (effectStep: number, hasDecor: boolean) => {
    const { activeIndex, isFigureFocused, slots } = getProps();
    const { effects } = room;
    const slot = slots.at(activeIndex < 0 ? slots.length : activeIndex);
    const subject = slot ?? (isFigureFocused ? { clearance: FIGURE_CLEARANCE } : null);
    let rest = 0;
    /** 값을 목표 쪽으로 옮기고 남은 차이를 더합니다. */
    const approach = (value: number, target: number, step: number) => {
      const next = value + (target - value) * step;
      rest += Math.abs(target - next);
      return next;
    };

    effects.cut = approach(
      effects.cut,
      subject ? resolveCutDistance(subject, goal.distance) : 0,
      effectStep,
    );
    // 확대 중 카메라가 가림 효과보다 먼저 다가가도 작품 앞의 여유 공간은 남깁니다.
    if (slot) effects.cut = Math.min(effects.cut, resolveCutDistance(slot, now.distance));
    effects.artLight = approach(effects.artLight, slot ? 0 : OVERVIEW_ART_LIGHT, effectStep);
    effects.walker = approach(effects.walker, subject ? 0 : 1, effectStep);
    effects.appear = approach(effects.appear, hasDecor ? 1 : 0, effectStep);

    return rest;
  };

  /** 지금 액자나 피규어 앞에 서 있는지 확인합니다. */
  const isFocused = () => getProps().activeIndex in getProps().slots || getProps().isFigureFocused;

  /** 작품 앞에서는 먼저 정면 구도로 돌아오고, 거기서 한 번 더 축소하면 방으로 물러납니다. */
  const zoomBy = (factor: number, canLeave = false) => {
    const { isPaused, isFigureFocused, onLeave } = getProps();
    if (isPaused || factor === 1) return;
    if (isFocused()) {
      if (factor < 1 && state.frameZoom === 1) {
        if (canLeave) onLeave();
        return;
      }
      if (isFigureFocused) return;
      const zoom = Math.min(2, Math.max(1, state.frameZoom * factor));
      goal.distance *= state.frameZoom / zoom;
      state.frameZoom = zoom;
    } else {
      const aspect = resolveAspect();
      state.zoomMode = 'manual';
      state.zoom = clampZoom(spec, aspect, state.zoom * factor);
      goal.distance = resolveOverviewDistance(spec, aspect, state.zoom);
    }
    state.transition = null;
    invalidate();
  };

  /** 마을과 같은 감도로 상하좌우를 둘러봅니다. */
  const look = (deltaX: number, deltaY: number) => {
    state.transition = null;
    const height = resolveVisibleHeight();
    state.pitch = Math.max(
      PITCH.min,
      Math.min(PITCH.max, state.pitch + dragRadians(deltaY, height)),
    );
    goal.pitch = state.pitch;
    const yaw = state.yaw - dragRadians(deltaX, height);
    state.yaw = clampYaw(yaw, spec.camera.maxYaw);
    goal.yaw = resistYaw(yaw, spec.camera.maxYaw);
    invalidate();
  };

  /** 피규어 앞에서 좌우로 끌면 둘레를 돕니다. */
  const lookAround = (deltaX: number) => {
    const { figure } = getProps().spec;
    if (!figure) return;

    state.transition = null;
    state.figureYaw -= deltaX * FIGURE_YAW_PER_PIXEL;
    goal.yaw = figure.rotationY + resistYaw(state.figureYaw, figure.maxYaw);
    invalidate();
  };

  /** 피규어 앞에서 좌우 키를 누르면 한 걸음씩 둘레를 돕니다. */
  const stepAround = (step: number) => {
    const { figure } = getProps().spec;
    if (!figure) return;

    state.transition = null;
    state.figureYaw = clampYaw(state.figureYaw + step * FIGURE_YAW_STEP, figure.maxYaw);
    goal.yaw = figure.rotationY + state.figureYaw;
    invalidate();
  };

  /** 손을 떼면 넘어간 만큼 되돌아옵니다. */
  const settleYaw = () => {
    const { figure } = getProps().spec;
    if (getProps().isFigureFocused && figure) {
      state.figureYaw = clampYaw(state.figureYaw, figure.maxYaw);
      goal.yaw = figure.rotationY + state.figureYaw;
      invalidate();
    }
    if (isFocused()) return;

    goal.yaw = state.yaw;
    invalidate();
  };

  // 작품 배치는 방을 열 때 정해집니다. 늦게 받는 장식이 그려지면 한 번 더 계산합니다.
  let includesDecor = false;
  let targets = [...listArts(), ...room.pickTargets];

  /** 손가락은 끝이 굵어 빗나가면 둘레도 찾습니다. 같은 입력의 모든 점은 같은 렌즈와 구도를 씁니다. */
  const pick = ({ clientX, clientY, pointerType }: PointerEvent) => {
    const offsets = pointerType === 'touch' ? TOUCH_OFFSETS : [[0, 0]];
    const rect = element.getBoundingClientRect();
    const pose = resolvePose(now);
    const camera = lens();

    for (const [offsetX, offsetY] of offsets) {
      const ray = resolveRay(pose, camera, {
        x: (clientX + offsetX - rect.left) / rect.width,
        y: (clientY + offsetY - rect.top) / rect.height,
      });
      const picked = pickTarget(targets, pose.position, ray, room.effects.cut);
      if ((picked.touch && !isFocused()) || picked.lamp || picked.index >= 0 || picked.isFigure)
        return picked;
    }

    return { index: -1, isFigure: false, lamp: undefined, touch: undefined };
  };

  /** 누르기 시작합니다. */
  const handleDown = (event: PointerEvent) => {
    if (getProps().isPaused || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.pointerType === 'touch') swipeTracker.down(event);

    element.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    firstPinchMove = pointers.size === 2;
    if (pointers.size === 1) tap.down(event);
    else tap.cancel();
  };

  /** 한 손가락은 둘러보고, 두 손가락은 확대합니다. */
  const handleMove = (event: PointerEvent) => {
    const last = pointers.get(event.pointerId);
    if (!last) {
      if (event.pointerType !== 'mouse' || pointers.size > 0) return;
      const { index, isFigure, lamp, touch } = pick(event);
      const isPickable = touch || lamp || index >= 0 || (isFigure && !getProps().isFigureFocused);
      element.style.cursor = isPickable
        ? 'pointer'
        : isFocused() && !getProps().isFigureFocused
          ? 'auto'
          : 'grab';
      return;
    }

    const pinchDistance = pointers.size === 2 ? measureGap() : 0;
    const deltaX = event.clientX - last.x;
    const deltaY = event.clientY - last.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    tap.move(event);

    if (pointers.size === 2) {
      const distance = measureGap();
      if (pinchDistance > 0 && distance > 0 && distance !== pinchDistance) {
        zoomBy(distance / pinchDistance, firstPinchMove);
        firstPinchMove = false;
      }
    } else if (pointers.size === 1 && !tap.pending) {
      if (getProps().isFigureFocused) lookAround(deltaX);
      else if (!isFocused()) look(deltaX, deltaY);
    }
  };

  /** 움직이지 않고 떼면 고르기, 작품 앞에서 빠르게 밀면 이웃한 작품입니다. */
  const handleUp = (event: PointerEvent) => {
    const swipeStep = event.pointerType === 'touch' ? swipeTracker.up(event) : null;
    const wasDown = pointers.delete(event.pointerId);
    if (!wasDown) return;
    settleYaw();

    const {
      activeIndex: current,
      onLeave,
      onMove,
      onSelect,
      onSelectFigure,
      onToggleLamp,
    } = getProps();
    if (swipeStep && current in getProps().slots) return onMove(swipeStep);
    if (!tap.up(event) || getProps().isPaused) return;

    const { index, isFigure, lamp, touch } = pick(event);
    if (touch) touch();
    else if (lamp) onToggleLamp(lamp);
    else if (isFigure) onSelectFigure();
    else if (index >= 0) onSelect(index);
    else if (isFocused()) onLeave();
  };

  /** 브라우저가 손짓을 가져가면 누르지 않은 것으로 봅니다. */
  const handleCancel = (event: PointerEvent) => {
    tap.cancel();
    swipeTracker.cancel(event);
    if (pointers.delete(event.pointerId)) settleYaw();
  };

  /** 휠로 확대하거나 축소합니다. */
  const handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (!event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const first = event.timeStamp - lastWheelAt > WHEEL_GAP_MS;
    lastWheelAt = event.timeStamp;
    zoomBy(wheelFactor(event, resolveVisibleHeight()), first);
  };

  /** 걷기 입력을 멈춘 동안 작품은 확대하고, 피규어 앞에서는 좌우 키로 둘레를 돕니다. */
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
    if (!isFocused() || getProps().isPaused) return;
    if (!getProps().isFigureFocused) {
      const zoom = zoomKey(event.key);
      if (zoom !== 0) zoomBy(1.15 ** zoom, !event.repeat);
      return;
    }
    if (event.shiftKey || !(event.code in AROUND_KEYS)) return;
    event.preventDefault();
    stepAround(AROUND_KEYS[event.code]);
  };

  element.addEventListener('pointerdown', handleDown);
  element.addEventListener('pointermove', handleMove);
  element.addEventListener('pointerup', handleUp);
  element.addEventListener('pointercancel', handleCancel);
  element.addEventListener('lostpointercapture', handleCancel);
  element.addEventListener('wheel', handleWheel, { passive: false });
  window.addEventListener('keydown', handleKeyDown);

  return {
    destroy: () => {
      element.removeEventListener('pointerdown', handleDown);
      element.removeEventListener('pointermove', handleMove);
      element.removeEventListener('pointerup', handleUp);
      element.removeEventListener('pointercancel', handleCancel);
      element.removeEventListener('lostpointercapture', handleCancel);
      element.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
    },

    /** 지금 카메라의 좌우 각도입니다. 화면에서 민 방향을 바닥의 방향으로 바꿀 때 씁니다. */
    getYaw: () => now.yaw,

    /** 작품이나 피규어 앞에 서 있는지입니다. */
    isFocused,

    /** 키보드로 둘러보고 확대합니다. */
    lookWithKeys: ({ turn, zoom }: { turn: number; zoom: number }, delta: number) => {
      if (isFocused()) return;
      if (turn !== 0) {
        state.transition = null;
        state.yaw = clampYaw(
          state.yaw - turn * KEY_TURN_SPEED * delta,
          getProps().spec.camera.maxYaw,
        );
        goal.yaw = state.yaw;
      }
      if (zoom !== 0) zoomBy(Math.exp(zoom * KEY_ZOOM_SPEED * delta));
      invalidate();
    },

    /** 액자 안의 그림이 화면의 어디에 보이는지 잽니다. 감상 화면이 이 자리에서부터 커집니다. */
    measureFrame: ((index: number) => {
      const work = getProps().works.at(index);
      if (!work) return null;

      const { item, slot } = work;
      const { art, offsetY } = resolveFrame(slot, item.aspect);
      const rect = element.getBoundingClientRect();
      const pose = resolvePose(now);
      const toScreen = (side: -1 | 1) => {
        const corner: Point = [(art.width / 2) * side, offsetY - (art.height / 2) * side, 0];
        const { x, y } = projectPoint(pose, lens(), placeInSlot(slot, corner));

        return { x: rect.left + x * rect.width, y: rect.top + y * rect.height };
      };
      const start = toScreen(-1);
      const end = toScreen(1);

      return { height: end.y - start.y, left: start.x, top: start.y, width: end.x - start.x };
    }) satisfies MeasureFrame,

    /**
     * 한 프레임을 진행합니다.
     *
     * @param elapsed 지난 프레임부터 지난 시간(초)입니다.
     * @param hasDecor 장식이 놓였는지입니다.
     * @param isWalking 방 안에서 걷는 입력이 들어왔는지입니다.
     * @returns 카메라의 자리와 세로 시야각, 다음 프레임도 그려야 하는지와 전구를 갱신할지입니다.
     */
    step: (
      elapsed: number,
      hasDecor: boolean,
      isWalking = false,
    ): { fov: number; isMoving: boolean; lampsChanged: boolean; pose: CameraPose } => {
      const { reducedMotion } = getProps();
      // 멈췄다가 다시 그리는 첫 프레임은 그동안 쉰 시간이 그대로 들어옵니다.
      const delta = state.isMoving ? Math.min(elapsed, 0.05) : 1 / 60;
      const isInstant = reducedMotion || !state.isPlaced;
      if (hasDecor !== includesDecor) {
        includesDecor = hasDecor;
        targets = [...listArts(), ...room.pickTargets];
      }

      aim();
      if (isWalking && state.zoomMode === 'entry' && !isFocused()) {
        state.zoomMode = 'walk';
        const aspect = resolveAspect();
        state.zoom = clampZoom(spec, aspect, resolveRoomWalkZoom(spec, aspect, true));
        goal.distance = resolveOverviewDistance(spec, aspect, state.zoom);
        state.transition = 'walkZoom';
      }
      if (!isFocused())
        Object.assign(
          goal.target,
          resolveFollowTarget(getProps().spec, walker, {
            aspect: resolveAspect(),
            distance: goal.distance,
            pitch: goal.pitch,
            yaw: goal.yaw,
          }),
        );
      const followRate = isWalking && resolveAspect() < 1 ? PORTRAIT_FOLLOW_RATE : FOLLOW_RATE;
      moveView(
        now,
        velocity,
        goal,
        state.transition === 'subject' ? TRAVEL_RATE : followRate,
        isInstant ? Number.POSITIVE_INFINITY : delta,
        state.transition ? TRAVEL_RATE : FOLLOW_RATE,
      );
      const { fading, lampsChanged } = stepLamps(delta);
      state.isPlaced = true;
      const rest = stepEffects(isInstant ? 1 : 1 - Math.exp(-EFFECT_DAMPING * delta), hasDecor);

      state.isMoving = fading || !isSettled(now, velocity, goal) || rest >= 0.004;
      if (!state.isMoving) state.transition = null;

      return { fov: lens().fov, isMoving: state.isMoving, lampsChanged, pose: resolvePose(now) };
    },
  };
};
