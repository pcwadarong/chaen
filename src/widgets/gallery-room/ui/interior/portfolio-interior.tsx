'use client';

import React from 'react';

import { Box, ContactShadow, KeyLight } from '@/entities/gallery/ui/gallery-scene-parts';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import type { GalleryInteriorProps } from '@/widgets/gallery-room/model/gallery-room-layout';
import { createPlanksDraw, createPlasterDraw } from '@/widgets/gallery-room/model/room-textures';
import { RoomSurfaces } from '@/widgets/gallery-room/ui/interior/room-surfaces';

const drawFloor = createPlanksDraw(['#a98566', '#9d7a5c', '#b38f70'], '#75583f');
const drawWall = createPlasterDraw('#d5dee6', '#a9b8c6');

/**
 * 포트폴리오를 거는 사무실입니다.
 */
export const PortfolioInterior = ({ depth }: GalleryInteriorProps) => {
  const floor = useCanvasTexture(drawFloor, 512, 512);
  const wall = useCanvasTexture(drawWall, 512, 512);

  return (
    <>
      <hemisphereLight args={['#ffffff', '#e6dccf', 2.2]} />
      <KeyLight color="#ffffff" depth={depth} intensity={1.1} offset={[-4, 8, 4]} />
      <RoomSurfaces
        baseColor="#2f3b48"
        ceilingColor="#f4f7fa"
        depth={depth}
        edgeShade={0.2}
        floor={floor}
        railColor="#eef2f5"
        wainscot={null}
        wainscotHeight={0}
        wall={wall}
      />
      <ContactShadow position={[0, -depth + 3.4]} size={[3.4, 1.8]} />
      <Box args={[2.6, 0.16, 0.8]} color="#3f6fa3" position={[0, 0.44, -depth + 3.4]} />
      {[-1.1, 1.1].map(x => (
        <Box args={[0.1, 0.36, 0.7]} color="#2f3b48" key={x} position={[x, 0.18, -depth + 3.4]} />
      ))}
    </>
  );
};
