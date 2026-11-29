'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasTexture, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import {
  GALLERY_ROOM,
  type GalleryRoomLayout,
  resolveCameraStop,
} from '@/widgets/gallery-room/model/gallery-room-layout';
import type { GalleryRoomTheme } from '@/widgets/gallery-room/model/gallery-room-theme';
import { GalleryRoomFrame } from '@/widgets/gallery-room/ui/gallery-room-frame';

const NEARBY_FRAME_DISTANCE = 5;
const CAMERA_DAMPING = 3.2;
const DRAG_YAW_PER_PIXEL = 0.004;
const MAX_LOOK_YAW = 1.1;
const CEILING_LIGHT_GAP = 6;

/**
 * 액자 주변에 번지는 조명 빛을 그립니다. 액자마다 실제 조명을 두는 비용을 대신합니다.
 */
const createGlowTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');

  if (context) {
    const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, '#ffe7bd');
    gradient.addColorStop(1, '#000000');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }

  return new CanvasTexture(canvas);
};

type CameraRigProps = { activeIndex: number; layout: GalleryRoomLayout; reducedMotion: boolean };

/**
 * 선택한 액자 앞으로 카메라를 옮깁니다. 끌면 제자리에서 둘러봅니다.
 */
const CameraRig = ({ activeIndex, layout, reducedMotion }: CameraRigProps) => {
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const size = useThree(state => state.size);
  const lookYawRef = useRef(0);
  const isPlacedRef = useRef(false);
  const stop = useMemo(() => {
    const { position, target } = resolveCameraStop(
      layout.frames[activeIndex],
      size.width / Math.max(size.height, 1),
    );
    const positionVector = new Vector3(...position);
    const rotation = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(positionVector, new Vector3(...target), new Vector3(0, 1, 0)),
    );

    return { position: positionVector, rotation };
  }, [activeIndex, layout, size.height, size.width]);
  const scratch = useMemo(
    () => ({ axis: new Vector3(0, 1, 0), goal: new Quaternion(), yaw: new Quaternion() }),
    [],
  );

  useEffect(() => {
    lookYawRef.current = 0;
  }, [activeIndex]);

  useEffect(() => {
    let lastX: number | null = null;

    const handleDown = (event: PointerEvent) => {
      lastX = event.clientX;
    };
    const handleMove = (event: PointerEvent) => {
      if (lastX === null) return;

      lookYawRef.current = MathUtils.clamp(
        lookYawRef.current + (event.clientX - lastX) * DRAG_YAW_PER_PIXEL,
        -MAX_LOOK_YAW,
        MAX_LOOK_YAW,
      );
      lastX = event.clientX;
    };
    const handleEnd = () => {
      lastX = null;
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
    const isInstant = reducedMotion || !isPlacedRef.current;
    const alpha = isInstant ? 1 : 1 - Math.exp(-CAMERA_DAMPING * Math.min(delta, 0.1));

    scratch.yaw.setFromAxisAngle(scratch.axis, lookYawRef.current);
    scratch.goal.copy(scratch.yaw).multiply(stop.rotation);
    camera.position.lerp(stop.position, alpha);
    camera.quaternion.slerp(scratch.goal, alpha);
    isPlacedRef.current = true;
  });

  return null;
};

/**
 * 복도의 바닥, 벽, 천장, 조명, 러그, 벤치입니다.
 */
const RoomShell = ({ depth, theme }: { depth: number; theme: GalleryRoomTheme }) => {
  const { frontZ, halfWidth, height } = GALLERY_ROOM;
  const length = depth + frontZ;
  const centerZ = frontZ - length / 2;
  const lightCount = Math.max(2, Math.ceil(length / CEILING_LIGHT_GAP));
  const lightZs = Array.from(
    { length: lightCount },
    (_, index) => frontZ - ((index + 0.5) * length) / lightCount,
  );
  const sides = [-1, 1];

  return (
    <>
      <ambientLight intensity={1.5} />
      <hemisphereLight args={['#fff6e4', theme.floor, 0.9]} />
      <pointLight color="#ffe2b0" decay={1.2} intensity={14} position={[0, height - 0.6, 0]} />
      <pointLight
        color="#ffe2b0"
        decay={1.2}
        intensity={14}
        position={[0, height - 0.6, -depth + 2.5]}
      />
      <mesh position={[0, 0, centerZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[halfWidth * 2, length]} />
        <meshStandardMaterial color={theme.floor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.012, centerZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.4, length - 1.6]} />
        <meshStandardMaterial color={theme.rug} roughness={1} />
      </mesh>
      <mesh position={[0, height, centerZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[halfWidth * 2, length]} />
        <meshStandardMaterial color={theme.ceiling} roughness={1} />
      </mesh>
      {sides.map(side => (
        <group key={side} position={[side * halfWidth, 0, centerZ]}>
          <mesh position={[0, height / 2, 0]} rotation-y={(-side * Math.PI) / 2}>
            <planeGeometry args={[length, height]} />
            <meshStandardMaterial color={theme.wall} roughness={0.95} />
          </mesh>
          {[0.14, height - 0.1].map(y => (
            <mesh key={y} position={[-side * 0.03, y, 0]}>
              <boxGeometry args={[0.07, y < 1 ? 0.28 : 0.2, length]} />
              <meshStandardMaterial color={theme.accent} roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, height / 2, -depth]}>
        <planeGeometry args={[halfWidth * 2, height]} />
        <meshStandardMaterial color={theme.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, height / 2, frontZ]} rotation-y={Math.PI}>
        <planeGeometry args={[halfWidth * 2, height]} />
        <meshStandardMaterial color={theme.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.5, -depth + 0.02]}>
        <planeGeometry args={[2.1, 3]} />
        <meshStandardMaterial color={theme.accent} roughness={0.75} />
      </mesh>
      <mesh position={[0.75, 1.45, -depth + 0.06]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#efe2bd" metalness={0.5} roughness={0.35} />
      </mesh>
      {lightZs.map(z => (
        <mesh key={z} position={[0, height - 0.03, z]}>
          <boxGeometry args={[1.6, 0.05, 0.5]} />
          <meshBasicMaterial color="#fff3d6" />
        </mesh>
      ))}
      {lightZs.slice(1).map(z => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.7, 0.14, 1.7]} />
            <meshStandardMaterial color={theme.accent} roughness={0.9} />
          </mesh>
          {[-0.65, 0.65].map(legZ => (
            <mesh key={legZ} position={[0, 0.19, legZ]}>
              <boxGeometry args={[0.55, 0.38, 0.1]} />
              <meshStandardMaterial color={theme.frame} roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
};

type GalleryRoomCanvasProps = {
  activeIndex: number;
  layout: GalleryRoomLayout;
  onSelect: (index: number) => void;
  reducedMotion: boolean;
  theme: GalleryRoomTheme;
};

/**
 * 전시실 3D 장면입니다. 같은 동작을 하는 버튼이 바깥에 있어 보조 기술에는 노출하지 않습니다.
 */
export const GalleryRoomCanvas = ({
  activeIndex,
  layout,
  onSelect,
  reducedMotion,
  theme,
}: GalleryRoomCanvasProps) => {
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);
  const glowTexture = useMemo(createGlowTexture, []);

  useEffect(() => () => glowTexture.dispose(), [glowTexture]);

  return (
    <Canvas
      aria-hidden="true"
      camera={{ far: 120, fov: GALLERY_ROOM.fov, near: 0.1 }}
      dpr={[1, 1.5]}
      frameloop={frameloop}
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      style={{ touchAction: 'pan-y' }}
    >
      <color args={[theme.ceiling]} attach="background" />
      <CameraRig activeIndex={activeIndex} layout={layout} reducedMotion={reducedMotion} />
      <RoomShell depth={layout.depth} theme={theme} />
      {layout.frames.map((frame, index) => (
        <GalleryRoomFrame
          frame={frame}
          glowTexture={glowTexture}
          isNearby={Math.abs(index - Math.max(activeIndex, 0)) <= NEARBY_FRAME_DISTANCE}
          key={frame.item?.id ?? index}
          onSelect={frame.item ? () => onSelect(index) : undefined}
          theme={theme}
        />
      ))}
    </Canvas>
  );
};
