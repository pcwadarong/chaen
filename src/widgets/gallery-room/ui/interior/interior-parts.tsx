'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  type DirectionalLight,
  DoubleSide,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { GALLERY_ROOM } from '@/widgets/gallery-room/model/gallery-room-layout';
import {
  drawContactShadow,
  drawEdgeShade,
  useCanvasTexture,
} from '@/widgets/gallery-room/model/room-textures';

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

type PictureProps = {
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

type BoxInstance = { color: string; position: Vector3Tuple; size: Vector3Tuple; tilt?: number };

/**
 * 책처럼 수가 많은 상자를 한 번에 그립니다.
 */
export const InstancedBoxes = ({ items }: { items: readonly BoxInstance[] }) => {
  const meshRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new Object3D();
    const color = new Color();

    items.forEach((item, index) => {
      dummy.position.set(...item.position);
      dummy.rotation.set(0, 0, item.tilt ?? 0);
      dummy.scale.set(...item.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, color.set(item.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);

  return (
    <instancedMesh
      args={[undefined, undefined, items.length]}
      castShadow
      key={items.length}
      receiveShadow
      ref={meshRef}
    >
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
};

/**
 * 한 칸에 꽂힌 책들을 배치합니다. 높이와 두께가 조금씩 다르고 가끔 기울어 있습니다.
 */
export const createBookRow = ({
  colors,
  depth,
  shelfY,
  seed,
  width,
}: {
  colors: readonly string[];
  depth: number;
  seed: number;
  shelfY: number;
  width: number;
}): BoxInstance[] => {
  const books: BoxInstance[] = [];
  let state = seed * 9301 + 49297;
  const random = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  let x = -width / 2;

  while (x < width / 2 - 0.1) {
    const thickness = 0.045 + random() * 0.06;
    const height = 0.3 + random() * 0.16;
    const isLeaning = random() > 0.9;

    books.push({
      color: colors[Math.floor(random() * colors.length)],
      position: [x + thickness / 2, shelfY + height / 2, 0],
      size: [thickness * 0.92, height, depth * (0.72 + random() * 0.2)],
      tilt: isLeaning ? -0.12 : 0,
    });
    x += thickness + (isLeaning ? 0.06 : 0) + (random() > 0.93 ? 0.16 : 0);
  }

  return books;
};

/**
 * 위가 둥근 창의 윤곽입니다.
 */
export const useArchGeometry = (width: number, height: number) => {
  const geometry = useMemo(() => {
    const radius = width / 2;
    const shape = new Shape();
    shape.moveTo(-radius, 0);
    shape.lineTo(radius, 0);
    shape.lineTo(radius, height - radius);
    shape.absarc(0, height - radius, radius, 0, Math.PI, false);
    shape.lineTo(-radius, 0);

    const arch = new ShapeGeometry(shape, 24);
    const positions = arch.attributes.position;
    const uvs = arch.attributes.uv;
    for (let index = 0; index < positions.count; index += 1) {
      uvs.setXY(index, positions.getX(index) / width + 0.5, positions.getY(index) / height);
    }

    return arch;
  }, [height, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return geometry;
};

/** 텍스처 한 장이 덮는 실제 크기입니다. */
const TILE = { floor: 3, wainscot: 0.36, wall: 5 } as const;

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

/**
 * 면과 면이 만나는 자리의 음영입니다. 아래쪽 가장자리가 가장 어둡습니다.
 */
const EdgeShade = ({
  opacity,
  position,
  rotation,
  size,
  texture,
}: PictureProps & { opacity: number }) => (
  <mesh position={position} raycast={() => null} rotation={rotation}>
    <planeGeometry args={size} />
    <meshBasicMaterial
      alphaMap={texture}
      color="#1c1420"
      depthWrite={false}
      opacity={opacity}
      transparent
    />
  </mesh>
);

type RoomSurfacesProps = {
  baseColor: string;
  ceilingColor: string;
  depth: number;
  edgeShade: number;
  floor: Texture;
  railColor: string;
  wainscot: Texture | null;
  wainscotHeight: number;
  wall: Texture;
};

/**
 * 네 벽, 바닥, 천장입니다. 앞벽은 안쪽 면만 있고 몰딩이 없어, 문 밖에서 들어오는 시선을 막지 않습니다.
 */
export const RoomSurfaces = ({
  baseColor,
  ceilingColor,
  depth,
  edgeShade,
  floor,
  railColor,
  wainscot,
  wainscotHeight,
  wall,
}: RoomSurfacesProps) => {
  const { frontZ, halfWidth, height } = GALLERY_ROOM;
  const length = depth + frontZ;
  const centerZ = frontZ - length / 2;
  const shade = useCanvasTexture(drawEdgeShade, 8, 64);
  const walls = [
    { position: [-halfWidth, 0, centerZ], rotation: Math.PI / 2, width: length },
    { position: [halfWidth, 0, centerZ], rotation: -Math.PI / 2, width: length },
    { position: [0, 0, -depth], rotation: 0, width: halfWidth * 2 },
  ] as const;

  return (
    <>
      <TiledPlane
        height={length}
        map={floor}
        position={[0, 0, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        tileHeight={TILE.floor}
        tileWidth={TILE.floor}
        width={halfWidth * 2}
      />
      <mesh position={[0, height, centerZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[halfWidth * 2, length]} />
        <meshLambertMaterial color={ceilingColor} />
      </mesh>
      <TiledPlane
        height={height}
        map={wall}
        position={[0, height / 2, frontZ]}
        rotation={[0, Math.PI, 0]}
        tileHeight={TILE.wall}
        tileWidth={TILE.wall}
        width={halfWidth * 2}
      />
      {walls.map(({ position, rotation, width }) => (
        <group key={`${rotation}-${position[0]}`} position={[...position]} rotation-y={rotation}>
          <TiledPlane
            height={height}
            map={wall}
            position={[0, height / 2, 0]}
            tileHeight={TILE.wall}
            tileWidth={TILE.wall}
            width={width}
          />
          <EdgeShade
            opacity={edgeShade * 0.8}
            position={[0, 0.55, 0.026]}
            size={[width, 1.1]}
            texture={shade}
          />
          <EdgeShade
            opacity={edgeShade}
            position={[0, height - 0.65, 0.012]}
            rotation={[0, 0, Math.PI]}
            size={[width, 1.3]}
            texture={shade}
          />
          {[-1, 1].map(side => (
            <EdgeShade
              key={side}
              opacity={edgeShade * 0.75}
              position={[(side * (width - 1.4)) / 2, height / 2, 0.027]}
              rotation={[0, 0, (side * Math.PI) / 2]}
              size={[height, 1.4]}
              texture={shade}
            />
          ))}
          <EdgeShade
            opacity={edgeShade * 1.1}
            position={[0, 0.008, 0.6]}
            rotation={[-Math.PI / 2, 0, Math.PI]}
            size={[width, 1.2]}
            texture={shade}
          />
          <EdgeShade
            opacity={edgeShade}
            position={[0, height - 0.008, 0.7]}
            rotation={[Math.PI / 2, 0, 0]}
            size={[width, 1.4]}
            texture={shade}
          />
          {wainscot ? (
            <>
              <TiledPlane
                height={wainscotHeight}
                map={wainscot}
                position={[0, wainscotHeight / 2, 0.02]}
                tileHeight={wainscotHeight}
                tileWidth={TILE.wainscot}
                width={width}
              />
              <mesh position={[0, wainscotHeight, 0.045]}>
                <boxGeometry args={[width, 0.07, 0.09]} />
                <meshLambertMaterial color={railColor} />
              </mesh>
            </>
          ) : null}
          <mesh position={[0, 0.09, 0.04]}>
            <boxGeometry args={[width, 0.18, 0.07]} />
            <meshLambertMaterial color={baseColor} />
          </mesh>
          <mesh position={[0, height - 0.06, 0.05]}>
            <boxGeometry args={[width, 0.12, 0.1]} />
            <meshLambertMaterial color={railColor} />
          </mesh>
        </group>
      ))}
    </>
  );
};
