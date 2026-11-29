'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import React, { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import {
  GALLERY_ROOM,
  type GalleryInteriorProps,
  type GalleryRoomLayout,
  getLoadedFrameIndexes,
  resolveCameraStop,
} from '@/widgets/gallery-room/model/gallery-room-layout';
import { GALLERY_ROOM_THEMES } from '@/widgets/gallery-room/model/gallery-room-theme';
import { createSwipeTracker } from '@/widgets/gallery-room/model/resolve-swipe-step';
import { drawFrameShadow, drawPictureLight } from '@/widgets/gallery-room/model/room-textures';
import { GalleryRoomFrame } from '@/widgets/gallery-room/ui/gallery-room-frame';
import { CommercialInterior } from '@/widgets/gallery-room/ui/interior/commercial-interior';
import { PortfolioInterior } from '@/widgets/gallery-room/ui/interior/portfolio-interior';
import { WhimsicalInterior } from '@/widgets/gallery-room/ui/interior/whimsical-interior';

const CAMERA_DAMPING = 4.2;
const DRAG_RADIANS_PER_PIXEL = 0.0032;
const MAX_LOOK_YAW = 1.2;
const MAX_LOOK_PITCH = 0.35;
const ENTRANCE_DISTANCE = 3;

const ARRIVAL_DISTANCE = 0.25;

/** 화면에 보이는 액자의 위치와 크기입니다. 2D 감상 화면이 여기서부터 커집니다. */
export type FrameRect = { height: number; left: number; top: number; width: number };

export type MeasureFrame = (index: number) => FrameRect | null;

type CameraRigProps = Pick<
  GalleryRoomCanvasProps,
  'activeIndex' | 'layout' | 'measureFrameRef' | 'onArrive' | 'onSwipe' | 'reducedMotion'
>;

/**
 * 선택한 액자 앞으로 카메라를 옮깁니다. 끌면 제자리에서 둘러봅니다.
 */
const CameraRig = ({
  activeIndex,
  layout,
  measureFrameRef,
  onArrive,
  onSwipe,
  reducedMotion,
}: CameraRigProps) => {
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const size = useThree(state => state.size);
  const lookRef = useRef({ isDragging: false, pitch: 0, yaw: 0 });
  const isPlacedRef = useRef(false);
  const arrivedIndexRef = useRef<number | null>(null);
  const onSwipeRef = useRef(onSwipe);
  const stop = useMemo(() => {
    const { position, target } = resolveCameraStop(
      layout.frames[activeIndex],
      size.width / Math.max(size.height, 1),
      layout.depth,
    );
    const positionVector = new Vector3(...position);
    const rotation = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(positionVector, new Vector3(...target), new Vector3(0, 1, 0)),
    );

    return { position: positionVector, rotation };
  }, [activeIndex, layout, size.height, size.width]);
  const scratch = useMemo(
    () => ({
      goal: new Quaternion(),
      pitch: new Quaternion(),
      pitchAxis: new Vector3(1, 0, 0),
      yaw: new Quaternion(),
      yawAxis: new Vector3(0, 1, 0),
    }),
    [],
  );

  useEffect(() => {
    lookRef.current.yaw = 0;
    lookRef.current.pitch = 0;
    // 가던 길을 되돌아와 같은 작품에 다시 도착해도 알려야 합니다.
    arrivedIndexRef.current = null;
  }, [activeIndex]);

  useEffect(() => {
    onSwipeRef.current = onSwipe;
  }, [onSwipe]);

  useEffect(() => {
    measureFrameRef.current = index => {
      const frame = layout.frames[index];
      if (!frame) return null;

      const canvasRect = domElement.getBoundingClientRect();
      const toScreen = (side: -1 | 1) => {
        const [x, y, z] = frame.position;
        const point = new Vector3(
          x + Math.cos(frame.rotationY) * (frame.width / 2) * side,
          y - (frame.height / 2) * side,
          z - Math.sin(frame.rotationY) * (frame.width / 2) * side,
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
  }, [camera, domElement, layout, measureFrameRef]);

  useEffect(() => {
    const swipeTracker = createSwipeTracker();
    let drag: { pointerId: number; x: number; y: number } | null = null;

    const handleDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') swipeTracker.down(event);
      if (drag) return;

      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      lookRef.current.isDragging = true;
    };
    const handleMove = (event: PointerEvent) => {
      if (drag?.pointerId !== event.pointerId) return;

      const look = lookRef.current;
      look.yaw = MathUtils.clamp(
        look.yaw + (event.clientX - drag.x) * DRAG_RADIANS_PER_PIXEL,
        -MAX_LOOK_YAW,
        MAX_LOOK_YAW,
      );
      look.pitch = MathUtils.clamp(
        look.pitch + (event.clientY - drag.y) * DRAG_RADIANS_PER_PIXEL,
        -MAX_LOOK_PITCH,
        MAX_LOOK_PITCH,
      );
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const endDrag = ({ pointerId }: PointerEvent) => {
      if (drag?.pointerId !== pointerId) return;

      drag = null;
      lookRef.current.isDragging = false;
    };
    const handleUp = (event: PointerEvent) => {
      const swipeStep = event.pointerType === 'touch' ? swipeTracker.up(event) : null;
      endDrag(event);
      if (!swipeStep) return;

      lookRef.current.yaw = 0;
      lookRef.current.pitch = 0;
      onSwipeRef.current(swipeStep);
    };
    const handleCancel = (event: PointerEvent) => {
      swipeTracker.cancel(event);
      endDrag(event);
    };

    domElement.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);

    return () => {
      domElement.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
    };
  }, [domElement]);

  useFrame((_, delta) => {
    const step = 1 - Math.exp(-CAMERA_DAMPING * Math.min(delta, 0.1));

    // 문 밖에서 시작해 걸어 들어옵니다. 앞벽은 안쪽 면만 있어 시선을 막지 않습니다.
    if (!isPlacedRef.current) {
      camera.position.copy(stop.position);
      camera.quaternion.copy(stop.rotation);
      if (!reducedMotion) camera.position.z += ENTRANCE_DISTANCE;
      isPlacedRef.current = true;
    }

    const { isDragging, pitch, yaw } = lookRef.current;
    scratch.yaw.setFromAxisAngle(scratch.yawAxis, yaw);
    scratch.pitch.setFromAxisAngle(scratch.pitchAxis, pitch);
    scratch.goal.copy(scratch.yaw).multiply(stop.rotation).multiply(scratch.pitch);
    camera.position.lerp(stop.position, reducedMotion ? 1 : step);
    // 끄는 동안에는 손가락을 그대로 따라가야 해서 감쇠하지 않습니다.
    camera.quaternion.slerp(scratch.goal, reducedMotion || isDragging ? 1 : step);

    if (
      arrivedIndexRef.current !== activeIndex &&
      camera.position.distanceTo(stop.position) < ARRIVAL_DISTANCE
    ) {
      camera.updateMatrixWorld();
      arrivedIndexRef.current = activeIndex;
      onArrive(activeIndex);
    }
  });

  return null;
};

const INTERIORS: Record<GalleryHallId, React.ComponentType<GalleryInteriorProps>> = {
  commission: CommercialInterior,
  illustration: WhimsicalInterior,
  portfolio: PortfolioInterior,
};

/**
 * 벽에 걸린 모든 액자입니다. 그림자와 조명 텍스처는 한 장을 나눠 씁니다.
 */
const Frames = ({
  activeIndex,
  hallId,
  layout,
  onSelect,
}: Pick<GalleryRoomCanvasProps, 'activeIndex' | 'hallId' | 'layout' | 'onSelect'>) => {
  const lightTexture = useCanvasTexture(drawPictureLight, 128, 128);
  const shadowTexture = useCanvasTexture(drawFrameShadow, 128, 128);
  const theme = GALLERY_ROOM_THEMES[hallId];
  const loadedIndexes = useMemo(
    () => getLoadedFrameIndexes(layout.frames, activeIndex),
    [activeIndex, layout.frames],
  );

  return layout.frames.map((frame, index) => (
    <GalleryRoomFrame
      frame={frame}
      frameColor={theme.frames[index % theme.frames.length]}
      isNearby={loadedIndexes.has(index)}
      key={frame.item?.id ?? index}
      lightTexture={lightTexture}
      onSelect={frame.item ? () => onSelect(index) : undefined}
      shadowTexture={shadowTexture}
      theme={theme}
    />
  ));
};

type GalleryRoomCanvasProps = {
  activeIndex: number;
  hallId: GalleryHallId;
  layout: GalleryRoomLayout;
  measureFrameRef: RefObject<MeasureFrame | null>;
  onArrive: (index: number) => void;
  onSelect: (index: number) => void;
  onSwipe: (step: -1 | 1) => void;
  reducedMotion: boolean;
};

/**
 * 전시실 3D 장면입니다. 같은 동작을 하는 버튼이 바깥에 있어 보조 기술에는 노출하지 않습니다.
 */
export const GalleryRoomCanvas = ({
  activeIndex,
  hallId,
  layout,
  measureFrameRef,
  onArrive,
  onSelect,
  onSwipe,
  reducedMotion,
}: GalleryRoomCanvasProps) => {
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);
  const Interior = INTERIORS[hallId];

  return (
    <Canvas
      aria-hidden="true"
      camera={{ far: 140, fov: GALLERY_ROOM.fov, near: 0.1 }}
      dpr={[1, 1.75]}
      frameloop={frameloop}
      flat
      shadows
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      style={{ touchAction: 'none' }}
    >
      <CameraRig
        activeIndex={activeIndex}
        layout={layout}
        measureFrameRef={measureFrameRef}
        onArrive={onArrive}
        onSwipe={onSwipe}
        reducedMotion={reducedMotion}
      />
      {/* 그림자를 한 번만 그리므로, 가구 구성이 바뀌면 조명까지 새로 만듭니다. */}
      <Interior
        depth={layout.depth}
        hasSideFrames={layout.hasSideFrames}
        key={`${layout.depth}:${layout.hasSideFrames}`}
      />
      <Frames activeIndex={activeIndex} hallId={hallId} layout={layout} onSelect={onSelect} />
    </Canvas>
  );
};
