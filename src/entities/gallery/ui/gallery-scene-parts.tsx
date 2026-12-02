'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  type DirectionalLight,
  DoubleSide,
  PlaneGeometry,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { drawContactShadow } from '@/entities/gallery/lib/scene-textures';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';

type Vector3Tuple = [number, number, number];

type BoxProps = {
  args: Vector3Tuple;
  /** 천장 구조물은 벽을 가로지르는 그림자를 만들어 끕니다. */
  castShadow?: boolean;
  color: string;
  position: Vector3Tuple;
  rotation?: Vector3Tuple;
};

const CORNER_RADIUS = 0.035;
const MIN_ROUNDED_THICKNESS = 0.04;

/**
 * 가구를 이루는 단색 상자입니다. 모서리를 둥글려 빛이 걸리게 합니다.
 */
export const Box = ({
  args: [width, height, depth],
  castShadow = true,
  color,
  position,
  rotation,
}: BoxProps) => {
  const geometry = useMemo(() => {
    const thickness = Math.min(width, height, depth);

    return thickness < MIN_ROUNDED_THICKNESS
      ? new BoxGeometry(width, height, depth)
      : new RoundedBoxGeometry(width, height, depth, 2, Math.min(CORNER_RADIUS, thickness / 2.4));
  }, [depth, height, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      castShadow={castShadow}
      geometry={geometry}
      position={position}
      receiveShadow
      rotation={rotation}
    >
      <meshLambertMaterial color={color} />
    </mesh>
  );
};

/**
 * 가구의 그림자를 만드는 주 조명입니다.
 * 가구는 움직이지 않으므로 그림자를 한 번만 그려 매 프레임 비용을 없앱니다.
 */
export const KeyLight = ({
  color,
  depth,
  intensity,
  offset,
}: {
  color: string;
  depth: number;
  intensity: number;
  offset: Vector3Tuple;
}) => {
  const lightRef = useRef<DirectionalLight>(null);
  const centerZ = -depth + 5;

  useLayoutEffect(() => {
    const light = lightRef.current;
    if (!light) return;

    light.target.position.set(0, 0, centerZ);
    light.target.updateMatrixWorld();
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
  }, [centerZ]);

  return (
    <directionalLight
      castShadow
      color={color}
      intensity={intensity}
      position={[offset[0], offset[1], centerZ + offset[2]]}
      ref={lightRef}
      shadow-bias={-0.0006}
      shadow-camera-bottom={-9}
      shadow-camera-far={26}
      shadow-camera-left={-10}
      shadow-camera-near={1}
      shadow-camera-right={10}
      shadow-camera-top={9}
      shadow-mapSize={[1536, 1536]}
      shadow-normalBias={0.03}
      shadow-radius={5}
    />
  );
};

export type PictureProps = {
  position: Vector3Tuple;
  rotation?: Vector3Tuple;
  size: [number, number];
  texture: Texture;
};

/**
 * 조명의 영향을 받지 않는 그림 면입니다. 창밖 풍경과 화면에 씁니다.
 */
export const Picture = ({ position, rotation, size, texture }: PictureProps) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={size} />
    <meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>
);

/**
 * 물건이 바닥에 붙어 보이게 하는 그림자입니다.
 */
export const ContactShadow = ({
  opacity = 0.3,
  position,
  size,
}: {
  opacity?: number;
  position: [number, number];
  size: [number, number];
}) => {
  const texture = useCanvasTexture(drawContactShadow, 128, 128);

  return (
    <mesh position={[position[0], 0.02, position[1]]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={size} />
      <meshBasicMaterial
        alphaMap={texture}
        color="#000000"
        depthWrite={false}
        opacity={opacity}
        transparent
      />
    </mesh>
  );
};

/**
 * 벽이나 바닥에 더해지는 빛입니다. 실제 조명을 늘리지 않고 빛이 닿은 자리를 표현합니다.
 */
export const LightPatch = ({
  color,
  opacity,
  position,
  rotation,
  size,
  texture,
}: PictureProps & { color: string; opacity: number }) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={size} />
    <meshBasicMaterial
      alphaMap={texture}
      blending={AdditiveBlending}
      color={color}
      depthWrite={false}
      opacity={opacity}
      side={DoubleSide}
      toneMapped={false}
      transparent
    />
  </mesh>
);

/**
 * 방이 길어져도 무늬가 늘어나지 않도록 실제 크기에 맞춰 반복하는 면입니다.
 */
export const TiledPlane = ({
  height,
  map,
  position,
  rotation,
  tileHeight,
  tileWidth,
  width,
}: {
  height: number;
  map: Texture;
  position: Vector3Tuple;
  rotation?: Vector3Tuple;
  tileHeight: number;
  tileWidth: number;
  width: number;
}) => {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(width, height);
    const uvs = plane.attributes.uv;
    for (let index = 0; index < uvs.count; index += 1) {
      uvs.setXY(
        index,
        (uvs.getX(index) * width) / tileWidth,
        (uvs.getY(index) * height) / tileHeight,
      );
    }

    return plane;
  }, [height, tileHeight, tileWidth, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} position={position} receiveShadow rotation={rotation}>
      <meshLambertMaterial map={map} />
    </mesh>
  );
};
