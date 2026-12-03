'use client';

import { useLoader, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { TextureLoader } from 'three';

import { useSceneGltf } from '@/entities/scene/model/use-scene-gltf';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import type { CanvasFrameloop } from '@/shared/lib/three/use-render-when-visible';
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
import type {
  BakedSceneSpec,
  RoomDecor,
  RoomLighting,
} from '@/widgets/gallery-room/model/room-spec';
import { drawTabletScreen } from '@/widgets/gallery-room/model/room-textures';

/** 고른 때의 텍스처와 조명 세기입니다. */
export type RoomLook = {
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
 * 들어올 때 방문자의 시계(또는 주소의 `?time=`)로 때를 한 번 고르고, 그 때의 텍스처를 미리 받기 시작합니다.
 * 머무는 동안 빛이 바뀌면 방을 다시 만들어야 해서 다시 고르지 않습니다.
 *
 * @param spec 그릴 장면입니다.
 * @returns 고른 때의 텍스처 경로와 빛입니다.
 */
export const useRoomLook = (spec: BakedSceneSpec): RoomLook => {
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

  return look;
};

/**
 * 구운 장면을 받아 조립합니다. 다 되면 바닥에 비칠 방을 찍고 `onReady`를 부르며, 떠날 때 GPU에서 내립니다.
 * 잃었던 GPU 메모리를 되찾으면 three가 모델과 텍스처는 다시 올리지만, 찍어 둔 반사는 비어 있어 다시 찍습니다.
 *
 * @param params.spec 그릴 장면입니다.
 * @param params.look 고른 때의 텍스처와 빛입니다.
 * @param params.aspects 자리마다 걸 작품의 비율입니다.
 * @param params.onReady 장면이 처음 그려질 준비가 되면 부릅니다.
 * @returns 조립한 장면입니다.
 */
export const useBakedScene = ({
  aspects,
  look,
  onReady,
  spec,
}: {
  aspects: Readonly<Record<string, number>>;
  look: RoomLook;
  onReady: () => void;
  spec: BakedSceneSpec;
}): BakedRoom => {
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const invalidate = useThree(state => state.invalidate);
  const { scene: source } = useSceneGltf(spec.assets.model);
  const textures = useNamedTextures(look.paths);
  const room = useMemo(
    () => createBakedRoom(spec, source, textures, aspects, look.lighting),
    [aspects, look.lighting, source, spec, textures],
  );

  useEffect(() => {
    room.captureReflection(gl, scene);
    invalidate();
    onReady();

    return () => room.dispose();
  }, [gl, invalidate, onReady, room, scene]);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleRestored = () => {
      room.captureReflection(gl, scene);
      invalidate();
    };

    canvas.addEventListener('webglcontextrestored', handleRestored);

    return () => canvas.removeEventListener('webglcontextrestored', handleRestored);
  }, [gl, invalidate, room, scene]);

  return room;
};

/**
 * 태블릿, 조형물, 책, 피규어 같은 장식입니다. 방이 다 보인 뒤에 받기 시작하고, 받지 못해도 방은 그대로입니다.
 */
export const BakedDecor = ({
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
 * 화면에 다시 보일 때 한 프레임을 그립니다. 멈춰 있던 방은 스스로 다시 그리지 않습니다.
 */
export const RedrawOnReturn = ({ frameloop }: { frameloop: CanvasFrameloop }) => {
  const invalidate = useThree(state => state.invalidate);

  useEffect(() => {
    if (frameloop !== 'never') invalidate();
  }, [frameloop, invalidate]);

  return null;
};
