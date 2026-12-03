'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import { type Camera, Raycaster, Vector2, Vector3 } from 'three';

import type { BakedRoom } from '@/widgets/gallery-room/model/create-baked-room';
import type { MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { isTypingTarget } from '@/widgets/gallery-room/model/is-typing-target';
import { createSwipeTracker } from '@/widgets/gallery-room/model/resolve-swipe-step';
import {
  clampYaw,
  clampZoom,
  moveOnFloor,
  resistYaw,
  resolveCutDistance,
  resolveFigureDistance,
  resolveFocusDistance,
  resolveFrame,
  resolveOverviewDistance,
  type RoomWork,
} from '@/widgets/gallery-room/model/room-layout';
import type {
  RoomCamera,
  RoomLamp,
  RoomSlot,
  RoomSpec,
} from '@/widgets/gallery-room/model/room-spec';
import { stepSpring } from '@/widgets/gallery-room/model/spring';

export type RoomLamps = Record<RoomLamp, boolean>;

export type BakedRoomRigProps = {
  activeIndex: number;
  isFigureFocused: boolean;
  /** 감상 화면이 열려 있으면 방향키로 시선을 옮기지 않습니다. */
  isPaused: boolean;
  lamps: RoomLamps;
  measureFrameRef: RefObject<MeasureFrame | null>;
  onLeave: () => void;
  onMove: (step: -1 | 1) => void;
  onSelect: (index: number) => void;
  onSelectFigure: () => void;
  onToggleLamp: (lamp: RoomLamp) => void;
  reducedMotion: boolean;
  room: BakedRoom;
  /** 걸린 작품의 자리가 앞에 오고, 빈 자리가 뒤따릅니다. */
  slots: readonly RoomSlot[];
  /** 방의 카메라와 움직일 수 있는 범위입니다. 방이 바뀌지 않는 동안 같은 객체여야 합니다. */
  spec: RoomSpec;
  works: RoomWork[];
};

/** 손을 따라 움직일 때는 바짝 붙고, 작품을 오갈 때는 천천히 출발해 천천히 멈춥니다. */
const FOLLOW_RATE = 16;
const TRAVEL_RATE = 6.2;
const EFFECT_DAMPING = 5;
const LAMP_DAMPING = 9;
const OVERVIEW_ART_LIGHT = 0.62;
const PAN_SPEED = 4.4;
const TAP_DISTANCE = 6;
const TOUCH_OFFSETS = [
  [0, 0],
  [-12, 0],
  [12, 0],
  [0, -12],
  [0, 12],
];
const WHEEL_ZOOM_SPEED = 0.0016;
const YAW_PER_PIXEL = 0.0032;
const FIGURE_YAW_PER_PIXEL = 0.008;
const FIGURE_YAW_STEP = Math.PI / 18;
/** 피규어 앞에 서서, 그보다 가까이 있는 것을 걷어냅니다. */
const FIGURE_CLEARANCE = 0.3;
const FIGURE_LOOK_HEIGHT = 0.52;
const SETTLED_DISTANCE = 0.0004;
const SETTLED_SPEED = 0.004;
const PAN_KEYS: Record<string, readonly [number, number]> = {
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyS: [0, 1],
  KeyW: [0, -1],
};
const VIEW_KEYS = ['distance', 'pitch', 'yaw'] as const;
const AXES = ['x', 'y', 'z'] as const;

type View = { distance: number; pitch: number; target: Vector3; yaw: number };

/**
 * 시점의 초깃값을 만듭니다. 방 전체를 내려다보는 자리입니다.
 */
const createView = ({ home, pitch }: Pick<RoomCamera, 'home' | 'pitch'>): View => ({
  distance: 0,
  pitch,
  target: new Vector3(...home),
  yaw: 0,
});

/**
 * 목표 시점에 다 왔는지 확인합니다. 멈춘 동안에는 그리지 않기 위해 씁니다.
 */
const isSettled = (now: View, velocity: View, goal: View) =>
  Math.abs(now.distance - goal.distance) +
    Math.abs(now.pitch - goal.pitch) +
    Math.abs(now.yaw - goal.yaw) +
    now.target.distanceTo(goal.target) <
    SETTLED_DISTANCE &&
  Math.abs(velocity.distance) + velocity.target.length() + Math.abs(velocity.yaw) < SETTLED_SPEED;

/**
 * 시점을 목표로 한 걸음 옮깁니다. 시간이 무한하면 바로 도착합니다.
 */
const moveView = (now: View, velocity: View, goal: View, rate: number, delta: number) => {
  if (!Number.isFinite(delta)) {
    Object.assign(now, { distance: goal.distance, pitch: goal.pitch, yaw: goal.yaw });
    now.target.copy(goal.target);
    Object.assign(velocity, { distance: 0, pitch: 0, yaw: 0 });
    velocity.target.set(0, 0, 0);
    return;
  }

  for (const key of VIEW_KEYS) {
    const spring = { value: now[key], velocity: velocity[key] };
    stepSpring(spring, goal[key], rate, delta);
    now[key] = spring.value;
    velocity[key] = spring.velocity;
  }
  for (const axis of AXES) {
    const spring = { value: now.target[axis], velocity: velocity.target[axis] };
    stepSpring(spring, goal.target[axis], rate, delta);
    now.target[axis] = spring.value;
    velocity.target[axis] = spring.velocity;
  }
};

/**
 * 시점에서 카메라의 위치와 방향을 정합니다.
 */
const placeCamera = (camera: Camera, { distance, pitch, target, yaw }: View) => {
  camera.position.set(
    target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    target.y + Math.sin(pitch) * distance,
    target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(target);
};

/**
 * 방의 카메라와 손 조작입니다. 움직이는 것이 없으면 다음 프레임을 요청하지 않습니다.
 */
export const BakedRoomRig = (props: BakedRoomRigProps) => {
  const {
    activeIndex,
    isFigureFocused,
    lamps,
    measureFrameRef,
    reducedMotion,
    room,
    slots,
    spec,
    works,
  } = props;
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const invalidate = useThree(state => state.invalidate);
  const size = useThree(state => state.size);
  const aspect = size.width / Math.max(size.height, 1);
  const propsRef = useRef(props);
  const goal = useMemo(() => createView(spec.camera), [spec.camera]);
  const now = useMemo(() => createView(spec.camera), [spec.camera]);
  const velocity = useMemo<View>(
    () => ({ distance: 0, pitch: 0, target: new Vector3(), yaw: 0 }),
    [],
  );
  const stateRef = useRef({
    heldKeys: new Set<string>(),
    /** 작품을 오가는 중입니다. 도중에 손으로 움직이면 손을 따릅니다. */
    isTraveling: false,
    isMoving: false,
    isPlaced: false,
    /** 작품에 다가가기 전에 보던 곳입니다. */
    savedTarget: null as Vector3 | null,
    /** 방 전체를 볼 때 좌우로 돌린 각도입니다. 작품 앞에서도 잊지 않습니다. */
    yaw: 0,
    /** 피규어를 둘러본 각도입니다. 떠나면 잊습니다. */
    figureYaw: 0,
    zoom: 1,
  });
  const focusedSlot = slots[activeIndex] as RoomSlot | undefined;
  const focusedAspect = works[activeIndex]?.item.aspect;

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const state = stateRef.current;

    state.isTraveling = true;
    if (focusedSlot) {
      state.savedTarget ??= goal.target.clone();
      state.heldKeys.clear();
      const frame = resolveFrame(focusedSlot, focusedAspect);
      goal.target.set(...frame.position);
      goal.yaw = focusedSlot.rotationY;
      goal.pitch = focusedSlot.pitch ?? 0;
      goal.distance = resolveFocusDistance(spec.camera, frame, aspect);
    } else if (isFigureFocused && spec.figure) {
      const { figure } = spec;
      const [x, y, z] = figure.position;
      state.savedTarget ??= goal.target.clone();
      state.heldKeys.clear();
      state.figureYaw = 0;
      goal.target.set(x, y + figure.height * FIGURE_LOOK_HEIGHT, z);
      goal.yaw = figure.rotationY;
      goal.pitch = figure.pitch;
      goal.distance = resolveFigureDistance(spec.camera, figure, aspect);
    } else {
      if (state.savedTarget) goal.target.copy(state.savedTarget);
      state.savedTarget = null;
      goal.yaw = clampYaw(state.yaw, spec.camera.maxYaw);
      goal.pitch = spec.camera.pitch;
      goal.distance = resolveOverviewDistance(spec, aspect, state.zoom);
    }
    invalidate();
  }, [aspect, focusedAspect, focusedSlot, goal, invalidate, isFigureFocused, spec]);

  useEffect(() => {
    invalidate();
  }, [invalidate, lamps]);

  useEffect(() => {
    measureFrameRef.current = index => {
      const work = works[index];
      if (!work) return null;

      const { item, slot } = work;
      const { art, position } = resolveFrame(slot, item.aspect);
      const canvasRect = domElement.getBoundingClientRect();
      const toScreen = (side: -1 | 1) => {
        const [x, y, z] = position;
        const point = new Vector3(
          x + Math.cos(slot.rotationY) * (art.width / 2) * side,
          y - (art.height / 2) * side,
          z - Math.sin(slot.rotationY) * (art.width / 2) * side,
        ).project(camera);

        return {
          x: canvasRect.left + ((point.x + 1) / 2) * canvasRect.width,
          y: canvasRect.top + ((1 - point.y) / 2) * canvasRect.height,
        };
      };
      const start = toScreen(-1);
      const end = toScreen(1);

      return { height: end.y - start.y, left: start.x, top: start.y, width: end.x - start.x };
    };

    return () => {
      measureFrameRef.current = null;
    };
  }, [camera, domElement, measureFrameRef, works]);

  useEffect(() => {
    const state = stateRef.current;
    const swipeTracker = createSwipeTracker();
    const raycaster = new Raycaster();
    const pointers = new Map<string | number, { x: number; y: number }>();
    let movedDistance = 0;
    let pinchDistance = 0;

    /** 지금 액자나 피규어 앞에 서 있는지 확인합니다. */
    const isFocused = () =>
      propsRef.current.activeIndex in propsRef.current.slots || propsRef.current.isFigureFocused;

    /** 확대하거나 축소합니다. 작품 앞에서 축소하면 방 전체로 물러납니다. */
    const zoomBy = (factor: number) => {
      if (isFocused()) {
        if (factor < 1) propsRef.current.onLeave();
        return;
      }

      const { spec: currentSpec } = propsRef.current;
      state.isTraveling = false;
      state.zoom = clampZoom(currentSpec.camera, state.zoom * factor);
      const { clientHeight, clientWidth } = domElement;
      goal.distance = resolveOverviewDistance(
        currentSpec,
        clientWidth / Math.max(clientHeight, 1),
        state.zoom,
      );
      invalidate();
    };

    /** 화면의 거리를 바닥의 거리로 바꿔, 손가락이 움직인 만큼 바닥을 끌어옵니다. */
    const pan = (deltaX: number, deltaY: number) => {
      const { camera: roomCamera, panLimit } = propsRef.current.spec;
      const metersPerPixel =
        (2 * now.distance * Math.tan((roomCamera.fov * Math.PI) / 360)) /
        Math.max(domElement.clientHeight, 1);
      const { x, z } = moveOnFloor(
        panLimit,
        goal.target,
        -deltaX * metersPerPixel,
        (-deltaY * metersPerPixel) / Math.max(0.35, Math.sin(now.pitch)),
        now.yaw,
      );
      state.isTraveling = false;
      goal.target.setX(x).setZ(z);
      invalidate();
    };

    /** 좌우로 끌면 둘러보고, 위아래로 끌면 앞뒤로 갑니다. */
    const look = (deltaX: number, deltaY: number) => {
      state.isTraveling = false;
      state.yaw -= deltaX * YAW_PER_PIXEL;
      goal.yaw = resistYaw(state.yaw, propsRef.current.spec.camera.maxYaw);
      pan(0, deltaY);
    };

    /** 피규어 앞에서 좌우로 끌면 둘레를 돕니다. */
    const lookAround = (deltaX: number) => {
      const { figure } = propsRef.current.spec;
      if (!figure) return;

      state.isTraveling = false;
      state.figureYaw -= deltaX * FIGURE_YAW_PER_PIXEL;
      goal.yaw = figure.rotationY + resistYaw(state.figureYaw, figure.maxYaw);
      invalidate();
    };

    /** 피규어 앞에서 좌우 키를 누르면 한 걸음씩 둘레를 돕니다. */
    const stepAround = (step: number) => {
      const { figure } = propsRef.current.spec;
      if (!figure) return;

      state.isTraveling = false;
      state.figureYaw = clampYaw(state.figureYaw + step * FIGURE_YAW_STEP, figure.maxYaw);
      goal.yaw = figure.rotationY + state.figureYaw;
      invalidate();
    };

    /** 손을 떼면 넘어간 만큼 되돌아옵니다. */
    const settleYaw = () => {
      const { camera: roomCamera, figure } = propsRef.current.spec;
      state.yaw = clampYaw(state.yaw, roomCamera.maxYaw);
      if (propsRef.current.isFigureFocused && figure) {
        state.figureYaw = clampYaw(state.figureYaw, figure.maxYaw);
        goal.yaw = figure.rotationY + state.figureYaw;
        invalidate();
      }
      if (isFocused()) return;

      goal.yaw = state.yaw;
      invalidate();
    };

    /** 화면의 한 점에 있는 액자, 조명, 피규어를 찾습니다. 가려져 있거나 걷어낸 것은 고르지 않습니다. */
    const pickAt = (clientX: number, clientY: number) => {
      const rect = domElement.getBoundingClientRect();
      const { room: currentRoom, slots: currentSlots } = propsRef.current;
      const arts = currentSlots.map(({ id }) => currentRoom.getArt(id));
      const targets = [
        ...arts,
        ...currentRoom.switches.map(({ area }) => area),
        ...currentRoom.occluders,
        currentRoom.state.figure,
      ].filter(target => target !== undefined && target !== null);

      raycaster.setFromCamera(
        new Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      raycaster.near = currentRoom.uniforms.cut.value;
      const hits = raycaster.intersectObjects(targets, false).map(({ object }) => object);
      // 조명을 누를 자리가 실제 조명보다 커서 피규어 앞까지 나옵니다. 뒤에 피규어가 있으면 피규어를 고릅니다.
      const solid = hits.find(({ userData }) => !userData.lamp);
      const isFigure = solid !== undefined && solid === currentRoom.state.figure;
      const target = isFigure ? solid : hits[0];
      const lamp = target?.userData.lamp as RoomLamp | undefined;

      return { index: target ? arts.findIndex(art => art === target) : -1, isFigure, lamp };
    };

    /** 손가락은 끝이 굵어, 빗나가면 둘레도 찾아봅니다. */
    const pick = ({ clientX, clientY, pointerType }: PointerEvent) => {
      const offsets = pointerType === 'touch' ? TOUCH_OFFSETS : [[0, 0]];

      for (const [offsetX, offsetY] of offsets) {
        const picked = pickAt(clientX + offsetX, clientY + offsetY);
        if (picked.lamp || picked.index >= 0 || picked.isFigure) return picked;
      }

      return { index: -1, isFigure: false, lamp: undefined };
    };

    /** 누르기 시작합니다. */
    const handleDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (event.pointerType === 'touch') swipeTracker.down(event);

      domElement.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      movedDistance = pointers.size === 1 ? 0 : Number.POSITIVE_INFINITY;
      pinchDistance = 0;
    };

    /** 한 손가락은 둘러보고, 두 손가락은 확대하면서 옮깁니다. */
    const handleMove = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (!last) {
        if (event.pointerType !== 'mouse' || pointers.size > 0) return;
        const { index, isFigure, lamp } = pick(event);
        const isPickable = lamp || index >= 0 || (isFigure && !propsRef.current.isFigureFocused);
        domElement.style.cursor = isPickable
          ? 'pointer'
          : isFocused() && !propsRef.current.isFigureFocused
            ? 'auto'
            : 'grab';
        return;
      }

      const deltaX = event.clientX - last.x;
      const deltaY = event.clientY - last.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      movedDistance += Math.abs(deltaX) + Math.abs(deltaY);

      if (pointers.size === 2) {
        const [first, second] = [...pointers.values()];
        const distance = Math.hypot(first.x - second.x, first.y - second.y);
        if (pinchDistance > 0 && distance > 0) zoomBy(distance / pinchDistance);
        // 손가락마다 한 번씩 알려 오므로, 절반씩 더하면 두 손가락의 가운데가 움직인 거리입니다.
        if (!isFocused()) pan(deltaX / 2, deltaY / 2);
        pinchDistance = distance;
      } else if (pointers.size === 1 && movedDistance > TAP_DISTANCE) {
        if (propsRef.current.isFigureFocused) lookAround(deltaX);
        else if (!isFocused()) look(deltaX, deltaY);
      }
    };

    /** 움직이지 않고 떼면 고르기, 작품 앞에서 빠르게 밀면 이웃한 작품입니다. */
    const handleUp = (event: PointerEvent) => {
      const swipeStep = event.pointerType === 'touch' ? swipeTracker.up(event) : null;
      const wasDown = pointers.delete(event.pointerId);
      pinchDistance = 0;
      if (!wasDown) return;
      settleYaw();

      const {
        activeIndex: current,
        onLeave,
        onMove,
        onSelect,
        onSelectFigure,
        onToggleLamp,
      } = propsRef.current;
      if (swipeStep && current in propsRef.current.slots) return onMove(swipeStep);
      if (movedDistance > TAP_DISTANCE) return;

      const { index, isFigure, lamp } = pick(event);
      if (lamp) onToggleLamp(lamp);
      else if (isFigure) onSelectFigure();
      else if (index >= 0) onSelect(index);
      else if (isFocused()) onLeave();
    };

    /** 브라우저가 손짓을 가져가면 누르지 않은 것으로 봅니다. */
    const handleCancel = (event: PointerEvent) => {
      swipeTracker.cancel(event);
      pointers.delete(event.pointerId);
      pinchDistance = 0;
      settleYaw();
    };

    /** 휠로 확대하거나 축소합니다. 트랙패드를 가로로 쓸면 옆으로 갑니다. */
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        if (!isFocused()) pan(-event.deltaX, 0);
        return;
      }
      zoomBy(Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED));
    };

    /** 방향키와 WASD를 누르는 동안 시선을 옮깁니다. */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!(event.code in PAN_KEYS) || propsRef.current.isPaused) return;
      if (isTypingTarget(event.target)) return;

      const [side] = PAN_KEYS[event.code];
      if (propsRef.current.isFigureFocused && side !== 0) {
        event.preventDefault();
        stepAround(side);
        return;
      }
      if (isFocused()) return;

      event.preventDefault();
      state.isTraveling = false;
      state.heldKeys.add(event.code);
      invalidate();
    };
    const handleKeyUp = (event: KeyboardEvent) => state.heldKeys.delete(event.code);
    const releaseKeys = () => state.heldKeys.clear();

    domElement.addEventListener('pointerdown', handleDown);
    domElement.addEventListener('pointermove', handleMove);
    domElement.addEventListener('pointerup', handleUp);
    domElement.addEventListener('pointercancel', handleCancel);
    domElement.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseKeys);

    return () => {
      domElement.removeEventListener('pointerdown', handleDown);
      domElement.removeEventListener('pointermove', handleMove);
      domElement.removeEventListener('pointerup', handleUp);
      domElement.removeEventListener('pointercancel', handleCancel);
      domElement.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseKeys);
    };
  }, [camera, domElement, goal, invalidate, now]);

  useFrame((_, elapsed) => {
    const state = stateRef.current;
    // 멈췄다가 다시 그리는 첫 프레임은 그동안 쉰 시간이 그대로 들어옵니다.
    const delta = state.isMoving ? Math.min(elapsed, 0.05) : 1 / 60;
    const isInstant = reducedMotion || !state.isPlaced;
    const effectStep = isInstant ? 1 : 1 - Math.exp(-EFFECT_DAMPING * delta);
    const lampStep = reducedMotion ? 1 : 1 - Math.exp(-LAMP_DAMPING * delta);

    if (state.heldKeys.size > 0) {
      let x = 0;
      let z = 0;
      state.heldKeys.forEach(code => {
        x += PAN_KEYS[code][0];
        z += PAN_KEYS[code][1];
      });
      const length = Math.hypot(x, z) || 1;
      const next = moveOnFloor(
        spec.panLimit,
        goal.target,
        (x / length) * PAN_SPEED * delta,
        (z / length) * PAN_SPEED * delta,
        now.yaw,
      );
      goal.target.setX(next.x).setZ(next.z);
    }

    moveView(
      now,
      velocity,
      goal,
      state.isTraveling ? TRAVEL_RATE : FOLLOW_RATE,
      isInstant ? Number.POSITIVE_INFINITY : delta,
    );
    state.isPlaced = true;
    placeCamera(camera, now);

    const { cut } = room.uniforms;
    const cutGoal = focusedSlot
      ? resolveCutDistance(focusedSlot, goal.distance)
      : isFigureFocused
        ? resolveCutDistance({ clearance: FIGURE_CLEARANCE }, goal.distance)
        : 0;
    cut.value += (cutGoal - cut.value) * effectStep;

    const artLightGoal = focusedSlot ? 0 : OVERVIEW_ART_LIGHT;
    const { appear, artLight, lamps: lampUniform } = room.uniforms;
    const appearGoal = room.state.hasDecor ? 1 : 0;
    appear.value += (appearGoal - appear.value) * effectStep;
    // 켜 둔 조명은 그 때의 세기까지 밝아집니다. 밤에는 낮보다 밝습니다.
    const standGoal = lamps.stand ? room.lampLevel : 0;
    const shelfGoal = lamps.shelf ? room.lampLevel : 0;
    artLight.value += (artLightGoal - artLight.value) * effectStep;
    lampUniform.value.x += (standGoal - lampUniform.value.x) * lampStep;
    lampUniform.value.y += (shelfGoal - lampUniform.value.y) * lampStep;
    room.switches.forEach(({ lamp, material, off, on }) =>
      material.color.lerpColors(
        off,
        on,
        (lamp === 'stand' ? lampUniform.value.x : lampUniform.value.y) / room.lampLevel,
      ),
    );

    const isStill =
      state.heldKeys.size === 0 &&
      isSettled(now, velocity, goal) &&
      Math.abs(artLightGoal - artLight.value) +
        Math.abs(cutGoal - cut.value) +
        Math.abs(appearGoal - appear.value) +
        Math.abs(standGoal - lampUniform.value.x) +
        Math.abs(shelfGoal - lampUniform.value.y) <
        0.004;
    state.isMoving = !isStill;
    if (isStill) state.isTraveling = false;
    else invalidate();
  });

  return null;
};
