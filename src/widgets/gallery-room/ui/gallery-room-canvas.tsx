'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import {
  GALLERY_ROOM,
  type GalleryInteriorProps,
  type GalleryRoomLayout,
  getLoadedFrameIndexes,
  resolveCameraStop,
} from '@/widgets/gallery-room/model/gallery-room-layout';
import { GALLERY_ROOM_THEMES } from '@/widgets/gallery-room/model/gallery-room-theme';
import {
  drawFrameShadow,
  drawPictureLight,
  useCanvasTexture,
} from '@/widgets/gallery-room/model/room-textures';
import { GalleryRoomFrame } from '@/widgets/gallery-room/ui/gallery-room-frame';
import { CommercialInterior } from '@/widgets/gallery-room/ui/interior/commercial-interior';
import { PortfolioInterior } from '@/widgets/gallery-room/ui/interior/portfolio-interior';
import { WhimsicalInterior } from '@/widgets/gallery-room/ui/interior/whimsical-interior';

const CAMERA_DAMPING = 3;
const DRAG_RADIANS_PER_PIXEL = 0.0032;
const MAX_LOOK_YAW = 1.2;
const MAX_LOOK_PITCH = 0.35;
const ENTRANCE_DISTANCE = 3;

type CameraRigProps = { activeIndex: number; layout: GalleryRoomLayout; reducedMotion: boolean };

/**
 * 선택한 액자 앞으로 카메라를 옮깁니다. 끌면 제자리에서 둘러봅니다.
 */
const CameraRig = ({ activeIndex, layout, reducedMotion }: CameraRigProps) => {
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const size = useThree(state => state.size);
  const lookRef = useRef({ isDragging: false, pitch: 0, yaw: 0 });
  const isPlacedRef = useRef(false);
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
  }, [activeIndex]);

  useEffect(() => {
    let last: { x: number; y: number } | null = null;

    const handleDown = (event: PointerEvent) => {
      last = { x: event.clientX, y: event.clientY };
      lookRef.current.isDragging = true;
    };
    const handleMove = (event: PointerEvent) => {
      if (!last) return;

      const look = lookRef.current;
      look.yaw = MathUtils.clamp(
        look.yaw + (event.clientX - last.x) * DRAG_RADIANS_PER_PIXEL,
        -MAX_LOOK_YAW,
        MAX_LOOK_YAW,
      );
      look.pitch = MathUtils.clamp(
        look.pitch + (event.clientY - last.y) * DRAG_RADIANS_PER_PIXEL,
        -MAX_LOOK_PITCH,
        MAX_LOOK_PITCH,
      );
      last = { x: event.clientX, y: event.clientY };
    };
    const handleEnd = () => {
      last = null;
      lookRef.current.isDragging = false;
    };

    domElement.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);

    return () => {
      domElement.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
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
  onSelect: (index: number) => void;
  reducedMotion: boolean;
};

/**
 * 전시실 3D 장면입니다. 같은 동작을 하는 버튼이 바깥에 있어 보조 기술에는 노출하지 않습니다.
 */
export const GalleryRoomCanvas = ({
  activeIndex,
  hallId,
  layout,
  onSelect,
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
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      style={{ touchAction: 'none' }}
    >
      <CameraRig activeIndex={activeIndex} layout={layout} reducedMotion={reducedMotion} />
      <Interior depth={layout.depth} hasSideFrames={layout.hasSideFrames} />
      <Frames activeIndex={activeIndex} hallId={hallId} layout={layout} onSelect={onSelect} />
    </Canvas>
  );
};
