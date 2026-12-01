'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import { type Camera, Raycaster, Vector2, Vector3 } from 'three';

import {
  clampPan,
  clampZoom,
  COMMERCIAL_CAMERA,
  COMMERCIAL_SLOTS,
  type CommercialWork,
  fitArtwork,
  resolveCutDistance,
  resolveFocusDistance,
  resolveOverviewDistance,
} from '@/widgets/gallery-room/model/commercial-room-layout';
import type {
  CommercialLamp,
  CommercialRoom,
} from '@/widgets/gallery-room/model/create-commercial-room';
import type { MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { isTypingTarget } from '@/widgets/gallery-room/model/is-typing-target';
import { createSwipeTracker } from '@/widgets/gallery-room/model/resolve-swipe-step';

export type CommercialLamps = Record<CommercialLamp, boolean>;

export type CommercialRoomRigProps = {
  activeIndex: number;
  /** 감상 화면이 열려 있으면 방향키로 시선을 옮기지 않습니다. */
  isPaused: boolean;
  lamps: CommercialLamps;
  measureFrameRef: RefObject<MeasureFrame | null>;
  onLeave: () => void;
  onMove: (step: -1 | 1) => void;
  onSelect: (index: number) => void;
  onToggleLamp: (lamp: CommercialLamp) => void;
  reducedMotion: boolean;
  room: CommercialRoom;
  works: CommercialWork[];
};

const CAMERA_DAMPING = 6.5;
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
const SETTLED_DISTANCE = 0.0004;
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
type View = { distance: number; pitch: number; target: Vector3; yaw: number };

/**
 * 시점의 초깃값을 만듭니다.
 */
const createView = (): View => ({
  distance: 0,
  pitch: COMMERCIAL_CAMERA.pitch,
  target: new Vector3(...COMMERCIAL_CAMERA.home),
  yaw: 0,
});

/**
 * 목표 시점에 다 왔는지 확인합니다. 멈춘 동안에는 그리지 않기 위해 씁니다.
 */
const isSettled = (now: View, goal: View) =>
  Math.abs(now.distance - goal.distance) +
    Math.abs(now.pitch - goal.pitch) +
    Math.abs(now.yaw - goal.yaw) +
    now.target.distanceTo(goal.target) <
  SETTLED_DISTANCE;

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
export const CommercialRoomRig = (props: CommercialRoomRigProps) => {
  const { activeIndex, lamps, measureFrameRef, reducedMotion, room, works } = props;
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const invalidate = useThree(state => state.invalidate);
  const size = useThree(state => state.size);
  const aspect = size.width / Math.max(size.height, 1);
  const propsRef = useRef(props);
  const goal = useMemo(createView, []);
  const now = useMemo(createView, []);
  const stateRef = useRef({
    heldKeys: new Set<string>(),
    isPlaced: false,
    /** 작품에 다가가기 전에 보던 곳입니다. */
    savedTarget: null as Vector3 | null,
    zoom: 1,
  });
  const focusedSlot = COMMERCIAL_SLOTS[activeIndex];

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const state = stateRef.current;

    if (focusedSlot) {
      state.savedTarget ??= goal.target.clone();
      state.heldKeys.clear();
      goal.target.set(...focusedSlot.position);
      goal.yaw = focusedSlot.rotationY;
      goal.pitch = 0;
      goal.distance = resolveFocusDistance(focusedSlot, aspect);
    } else {
      if (state.savedTarget) goal.target.copy(state.savedTarget);
      state.savedTarget = null;
      goal.yaw = 0;
      goal.pitch = COMMERCIAL_CAMERA.pitch;
      goal.distance = resolveOverviewDistance(aspect, state.zoom);
    }
    invalidate();
  }, [aspect, focusedSlot, goal, invalidate]);

  useEffect(() => {
    invalidate();
  }, [invalidate, lamps]);

  useEffect(() => {
    measureFrameRef.current = index => {
      const work = works[index];
      if (!work) return null;

      const { item, slot } = work;
      const fitted = fitArtwork(slot, item.aspect);
      const canvasRect = domElement.getBoundingClientRect();
      const toScreen = (side: -1 | 1) => {
        const [x, y, z] = slot.position;
        const point = new Vector3(
          x + Math.cos(slot.rotationY) * (fitted.width / 2) * side,
          y - (fitted.height / 2) * side,
          z - Math.sin(slot.rotationY) * (fitted.width / 2) * side,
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

    /** 지금 액자 앞에 서 있는지 확인합니다. */
    const isFocused = () => propsRef.current.activeIndex in COMMERCIAL_SLOTS;

    /** 확대하거나 축소합니다. 작품 앞에서 축소하면 방 전체로 물러납니다. */
    const zoomBy = (factor: number) => {
      if (isFocused()) {
        if (factor < 1) propsRef.current.onLeave();
        return;
      }

      state.zoom = clampZoom(state.zoom * factor);
      const { clientHeight, clientWidth } = domElement;
      goal.distance = resolveOverviewDistance(clientWidth / Math.max(clientHeight, 1), state.zoom);
      invalidate();
    };

    /** 손가락이 움직인 만큼 바닥을 끌어옵니다. */
    const pan = (deltaX: number, deltaY: number) => {
      const metersPerPixel =
        (2 * now.distance * Math.tan((COMMERCIAL_CAMERA.fov * Math.PI) / 360)) /
        Math.max(domElement.clientHeight, 1);
      const { x, z } = clampPan(
        goal.target.x - deltaX * metersPerPixel,
        goal.target.z - (deltaY * metersPerPixel) / Math.max(0.35, Math.sin(now.pitch)),
      );
      goal.target.setX(x).setZ(z);
      invalidate();
    };

    /** 화면의 한 점에 있는 액자나 조명을 찾습니다. 가려져 있거나 걷어낸 것은 고르지 않습니다. */
    const pickAt = (clientX: number, clientY: number) => {
      const rect = domElement.getBoundingClientRect();
      const { room: currentRoom } = propsRef.current;
      const arts = COMMERCIAL_SLOTS.map(({ id }) => currentRoom.getArt(id));
      const targets = [
        ...arts,
        ...currentRoom.switches.map(({ area }) => area),
        ...currentRoom.occluders,
      ].filter(target => target !== undefined);

      raycaster.setFromCamera(
        new Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      raycaster.near = currentRoom.uniforms.cut.value;
      const hit = raycaster.intersectObjects(targets, false)[0]?.object;
      const lamp = hit?.userData.lamp as CommercialLamp | undefined;

      return { index: hit ? arts.findIndex(art => art === hit) : -1, lamp };
    };

    /** 손가락은 끝이 굵어, 빗나가면 둘레도 찾아봅니다. */
    const pick = ({ clientX, clientY, pointerType }: PointerEvent) => {
      const offsets = pointerType === 'touch' ? TOUCH_OFFSETS : [[0, 0]];

      for (const [offsetX, offsetY] of offsets) {
        const picked = pickAt(clientX + offsetX, clientY + offsetY);
        if (picked.lamp || picked.index >= 0) return picked;
      }

      return { index: -1, lamp: undefined };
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

    /** 한 손가락은 옮기고, 두 손가락은 확대합니다. */
    const handleMove = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (!last) {
        if (event.pointerType !== 'mouse' || pointers.size > 0) return;
        const { index, lamp } = pick(event);
        domElement.style.cursor = lamp || index >= 0 ? 'pointer' : isFocused() ? 'auto' : 'grab';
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
        pinchDistance = distance;
      } else if (pointers.size === 1 && movedDistance > TAP_DISTANCE && !isFocused())
        pan(deltaX, deltaY);
    };

    /** 움직이지 않고 떼면 고르기, 작품 앞에서 빠르게 밀면 이웃한 작품입니다. */
    const handleUp = (event: PointerEvent) => {
      const swipeStep = event.pointerType === 'touch' ? swipeTracker.up(event) : null;
      const wasDown = pointers.delete(event.pointerId);
      pinchDistance = 0;
      if (!wasDown) return;

      const { onLeave, onMove, onSelect, onToggleLamp } = propsRef.current;
      if (swipeStep && isFocused()) return onMove(swipeStep);
      if (movedDistance > TAP_DISTANCE) return;

      const { index, lamp } = pick(event);
      if (lamp) onToggleLamp(lamp);
      else if (index >= 0) onSelect(index);
      else if (isFocused()) onLeave();
    };

    /** 브라우저가 손짓을 가져가면 누르지 않은 것으로 봅니다. */
    const handleCancel = (event: PointerEvent) => {
      swipeTracker.cancel(event);
      pointers.delete(event.pointerId);
      pinchDistance = 0;
    };

    /** 휠로 확대하거나 축소합니다. */
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED));
    };

    /** 방향키와 WASD를 누르는 동안 시선을 옮깁니다. */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!(event.code in PAN_KEYS) || isFocused() || propsRef.current.isPaused) return;
      if (isTypingTarget(event.target)) return;

      event.preventDefault();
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
    const delta = Math.min(elapsed, 0.05);
    const cameraStep = reducedMotion || !state.isPlaced ? 1 : 1 - Math.exp(-CAMERA_DAMPING * delta);
    const lampStep = reducedMotion ? 1 : 1 - Math.exp(-LAMP_DAMPING * delta);

    if (state.heldKeys.size > 0) {
      let x = 0;
      let z = 0;
      state.heldKeys.forEach(code => {
        x += PAN_KEYS[code][0];
        z += PAN_KEYS[code][1];
      });
      const length = Math.hypot(x, z) || 1;
      const next = clampPan(
        goal.target.x + (x / length) * PAN_SPEED * delta,
        goal.target.z + (z / length) * PAN_SPEED * delta,
      );
      goal.target.setX(next.x).setZ(next.z);
    }

    now.distance += (goal.distance - now.distance) * cameraStep;
    now.pitch += (goal.pitch - now.pitch) * cameraStep;
    now.yaw += (goal.yaw - now.yaw) * cameraStep;
    now.target.lerp(goal.target, cameraStep);
    state.isPlaced = true;
    placeCamera(camera, now);

    const { cut } = room.uniforms;
    const cutGoal = focusedSlot ? resolveCutDistance(focusedSlot, goal.distance) : 0;
    cut.value += (cutGoal - cut.value) * cameraStep;

    const artLightGoal = focusedSlot ? 0 : OVERVIEW_ART_LIGHT;
    const { artLight, lamps: lampUniform } = room.uniforms;
    const standGoal = lamps.stand ? 1 : 0;
    const shelfGoal = lamps.shelf ? 1 : 0;
    artLight.value += (artLightGoal - artLight.value) * cameraStep;
    lampUniform.value.x += (standGoal - lampUniform.value.x) * lampStep;
    lampUniform.value.y += (shelfGoal - lampUniform.value.y) * lampStep;
    room.switches.forEach(({ lamp, material, off, on }) =>
      material.color.lerpColors(
        off,
        on,
        lamp === 'stand' ? lampUniform.value.x : lampUniform.value.y,
      ),
    );

    const isStill =
      state.heldKeys.size === 0 &&
      isSettled(now, goal) &&
      Math.abs(artLightGoal - artLight.value) +
        Math.abs(cutGoal - cut.value) +
        Math.abs(standGoal - lampUniform.value.x) +
        Math.abs(shelfGoal - lampUniform.value.y) <
        0.004;
    if (!isStill) invalidate();
  });

  return null;
};
