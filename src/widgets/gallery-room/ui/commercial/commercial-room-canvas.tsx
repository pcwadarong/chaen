'use client';

import { Canvas, useLoader, useThree } from '@react-three/fiber';
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { TextureLoader } from 'three';

import { useSceneGltf } from '@/entities/scene/model/use-scene-gltf';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  type CanvasFrameloop,
  useCanvasVisibilityFrameloop,
} from '@/shared/lib/three/use-render-when-visible';
import { COMMERCIAL_CAMERA } from '@/widgets/gallery-room/model/commercial-room-layout';
import {
  COMMERCIAL_BACKGROUND,
  COMMERCIAL_DECOR_PATH,
  COMMERCIAL_DECOR_TEXTURE_PATHS,
  COMMERCIAL_MODEL_PATH,
  COMMERCIAL_TEXTURE_PATHS,
  type CommercialRoom,
  createCommercialRoom,
} from '@/widgets/gallery-room/model/create-commercial-room';
import { drawTabletScreen } from '@/widgets/gallery-room/model/room-textures';
import { useCommercialArtworks } from '@/widgets/gallery-room/model/use-commercial-artworks';
import {
  CommercialRoomRig,
  type CommercialRoomRigProps,
} from '@/widgets/gallery-room/ui/commercial/commercial-room-rig';
import { RoomErrorBoundary } from '@/widgets/gallery-room/ui/room-error-boundary';

// 모델을 기다리는 동안 텍스처도 받습니다. 컴포넌트 안에서는 모델을 다 받은 뒤에야 받기 시작합니다.
useLoader.preload(TextureLoader, COMMERCIAL_TEXTURE_PATHS);

type CommercialRoomCanvasProps = Omit<CommercialRoomRigProps, 'room'> & { onReady: () => void };

/**
 * 태블릿, 조형물, 책, 피규어입니다. 방과 작품이 다 보인 뒤에 받기 시작하고, 받지 못해도 방은 그대로입니다.
 */
const Decor = ({ room }: { room: CommercialRoom }) => {
  const invalidate = useThree(state => state.invalidate);
  const { scene: source } = useSceneGltf(COMMERCIAL_DECOR_PATH);
  const textures = useLoader(TextureLoader, COMMERCIAL_DECOR_TEXTURE_PATHS);
  const screenTexture = useCanvasTexture(drawTabletScreen, 320, 208);

  useEffect(() => {
    const removeDecor = room.addDecor(source, textures, screenTexture);
    invalidate();

    return removeDecor;
  }, [invalidate, room, screenTexture, source, textures]);

  return null;
};

/**
 * 구운 방과 걸린 작품입니다.
 */
const Room = ({ onReady, ...props }: CommercialRoomCanvasProps) => {
  const { activeIndex, works } = props;
  const aspects = useMemo(
    () => Object.fromEntries(works.map(({ item, slot }) => [slot.id, item.aspect])),
    [works],
  );
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const invalidate = useThree(state => state.invalidate);
  const { scene: source } = useSceneGltf(COMMERCIAL_MODEL_PATH);
  const textures = useLoader(TextureLoader, COMMERCIAL_TEXTURE_PATHS);
  const room = useMemo(
    () => createCommercialRoom(source, textures, aspects),
    [aspects, source, textures],
  );
  /** 방을 다시 만들면 새 방에는 아직 작품이 없습니다. */
  const [hungRoom, setHungRoom] = useState<CommercialRoom | null>(null);

  useEffect(() => {
    room.captureReflection(gl, scene);
    invalidate();
    onReady();

    return () => room.dispose();
  }, [gl, invalidate, onReady, room, scene]);

  useEffect(() => {
    const canvas = gl.domElement;
    // 잃었던 GPU 메모리를 되찾으면 three가 모델과 텍스처는 다시 올리지만, 찍어 둔 반사는 비어 있습니다.
    const handleRestored = () => {
      room.captureReflection(gl, scene);
      invalidate();
    };

    canvas.addEventListener('webglcontextrestored', handleRestored);

    return () => canvas.removeEventListener('webglcontextrestored', handleRestored);
  }, [gl, invalidate, room, scene]);

  useCommercialArtworks({
    focusedIndex: activeIndex,
    onHung: () => {
      room.captureReflection(gl, scene);
      setHungRoom(room);
    },
    room,
    works,
  });

  return (
    <>
      <primitive dispose={null} object={room.group} />
      <CommercialRoomRig {...props} room={room} />
      {hungRoom === room ? (
        <RoomErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <Decor room={room} />
          </Suspense>
        </RoomErrorBoundary>
      ) : null}
    </>
  );
};

/**
 * 화면에 다시 보일 때 한 프레임을 그립니다. 멈춰 있던 방은 스스로 다시 그리지 않습니다.
 */
const RedrawOnReturn = ({ frameloop }: { frameloop: CanvasFrameloop }) => {
  const invalidate = useThree(state => state.invalidate);

  useEffect(() => {
    if (frameloop !== 'never') invalidate();
  }, [frameloop, invalidate]);

  return null;
};

/**
 * 커머셜 관의 3D 장면입니다. 같은 동작을 하는 버튼이 바깥에 있어 보조 기술에는 노출하지 않습니다.
 */
export const CommercialRoomCanvas = (props: CommercialRoomCanvasProps) => {
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);

  return (
    <Canvas
      aria-hidden="true"
      camera={{
        far: COMMERCIAL_CAMERA.far,
        fov: COMMERCIAL_CAMERA.fov,
        near: COMMERCIAL_CAMERA.near,
      }}
      dpr={[1, 1.75]}
      flat
      frameloop={frameloop === 'never' ? 'never' : 'demand'}
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      style={{ touchAction: 'none' }}
    >
      <color args={[COMMERCIAL_BACKGROUND]} attach="background" />
      <RedrawOnReturn frameloop={frameloop} />
      <Suspense fallback={null}>
        <Room {...props} />
      </Suspense>
    </Canvas>
  );
};
