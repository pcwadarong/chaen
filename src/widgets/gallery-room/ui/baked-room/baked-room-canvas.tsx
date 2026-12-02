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
import { type BakedRoom, createBakedRoom } from '@/widgets/gallery-room/model/create-baked-room';
import {
  listTexturePaths,
  nameTextures,
  type TexturePathTree,
} from '@/widgets/gallery-room/model/named-textures';
import {
  resolveDecorTexturePaths,
  resolveRoomLighting,
  resolveRoomTexturePaths,
  resolveRoomTime,
  type RoomDecorTexturePaths,
  type RoomTexturePaths,
} from '@/widgets/gallery-room/model/room-lighting';
import type { RoomDecor, RoomLighting } from '@/widgets/gallery-room/model/room-spec';
import { drawTabletScreen } from '@/widgets/gallery-room/model/room-textures';
import { useRoomArtworks } from '@/widgets/gallery-room/model/use-room-artworks';
import {
  BakedRoomRig,
  type BakedRoomRigProps,
} from '@/widgets/gallery-room/ui/baked-room/baked-room-rig';
import { RoomErrorBoundary } from '@/widgets/gallery-room/ui/room-error-boundary';

type BakedRoomCanvasProps = Omit<BakedRoomRigProps, 'room'> & { onReady: () => void };

/** 고른 때의 텍스처와 조명 세기입니다. */
type RoomLook = {
  decorPaths: RoomDecorTexturePaths | null;
  lighting: RoomLighting;
  paths: RoomTexturePaths;
};

/**
 * 받은 텍스처를 방의 이름대로 묶습니다. 같은 텍스처면 같은 묶음을 돌려줘 방을 다시 만들지 않습니다.
 *
 * @param paths 이름을 붙인 텍스처 경로입니다.
 * @returns 경로 묶음과 같은 모양으로 받은 텍스처입니다.
 */
const useNamedTextures = <T extends TexturePathTree>(paths: T) => {
  const list = useMemo(() => listTexturePaths(paths), [paths]);
  const textures = useLoader(TextureLoader, list);

  return useMemo(() => nameTextures(paths, textures), [paths, textures]);
};

/**
 * 태블릿, 조형물, 책, 피규어 같은 장식입니다. 방과 작품이 다 보인 뒤에 받기 시작하고, 받지 못해도 방은 그대로입니다.
 */
const Decor = ({
  decor,
  paths,
  room,
}: {
  decor: RoomDecor;
  paths: RoomDecorTexturePaths;
  room: BakedRoom;
}) => {
  const invalidate = useThree(state => state.invalidate);
  const { scene: source } = useSceneGltf(decor.model);
  const textures = useNamedTextures(paths);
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
const Room = ({ look, onReady, ...props }: BakedRoomCanvasProps & { look: RoomLook }) => {
  const { activeIndex, spec, works } = props;
  const aspects = useMemo(
    () => Object.fromEntries(works.map(({ item, slot }) => [slot.id, item.aspect])),
    [works],
  );
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const invalidate = useThree(state => state.invalidate);
  const { scene: source } = useSceneGltf(spec.assets.model);
  const textures = useNamedTextures(look.paths);
  const room = useMemo(
    () => createBakedRoom(spec, source, textures, aspects, look.lighting),
    [aspects, look.lighting, source, spec, textures],
  );
  /** 방을 다시 만들면 새 방에는 아직 작품이 없습니다. */
  const [hungRoom, setHungRoom] = useState<BakedRoom | null>(null);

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

  useRoomArtworks({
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
      <BakedRoomRig {...props} room={room} />
      {hungRoom === room && spec.assets.decor && look.decorPaths ? (
        <RoomErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <Decor decor={spec.assets.decor} paths={look.decorPaths} room={room} />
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
 * 빛을 구운 방의 3D 장면입니다. 보조 기술에는 노출하지 않습니다.
 * 같은 작품을 Lo-fi 목록에서 보고 열 수 있고, 방에서는 방향키와 Enter로도 고를 수 있습니다.
 */
export const BakedRoomCanvas = (props: BakedRoomCanvasProps) => {
  const { spec } = props;
  const { camera } = spec;
  // 들어올 때 한 번만 고릅니다. 머무는 동안 빛이 바뀌면 방을 다시 만들어야 합니다.
  const [time] = useState(() =>
    resolveRoomTime(new Date().getHours(), new URLSearchParams(window.location.search).get('time')),
  );
  const look = useMemo<RoomLook>(() => {
    const lighting = resolveRoomLighting(spec.lighting, time);

    return {
      decorPaths: spec.assets.decor ? resolveDecorTexturePaths(spec.assets.decor, lighting) : null,
      lighting,
      paths: resolveRoomTexturePaths(spec.assets, lighting),
    };
  }, [spec, time]);

  // 모델을 기다리는 동안 텍스처도 받습니다. 방 안에서는 모델을 다 받은 뒤에야 받기 시작합니다.
  // 이미 받는 중이거나 받은 것은 다시 받지 않습니다.
  useLoader.preload(TextureLoader, listTexturePaths(look.paths));

  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);

  return (
    <Canvas
      aria-hidden="true"
      camera={{ far: camera.far, fov: camera.fov, near: camera.near }}
      dpr={[1, 1.75]}
      flat
      frameloop={frameloop === 'never' ? 'never' : 'demand'}
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      style={{ touchAction: 'none' }}
    >
      <color args={[props.spec.background]} attach="background" />
      <RedrawOnReturn frameloop={frameloop} />
      <Suspense fallback={null}>
        <Room {...props} look={look} />
      </Suspense>
    </Canvas>
  );
};
