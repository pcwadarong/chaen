'use client';

import React from 'react';
import type { Texture } from 'three';

import { type PictureProps, TiledPlane } from '@/entities/gallery/ui/gallery-scene-parts';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import { GALLERY_ROOM } from '@/widgets/gallery-room/model/gallery-room-layout';
import { drawEdgeShade } from '@/widgets/gallery-room/model/room-textures';

/** 텍스처 한 장이 덮는 실제 크기입니다. */
const TILE = { floor: 3, wainscot: 0.36, wall: 5 } as const;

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
