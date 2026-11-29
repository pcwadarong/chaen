'use client';

import React, { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three';

import {
  Box,
  ContactShadow,
  createBookRow,
  InstancedBoxes,
  KeyLight,
  LightPatch,
  useArchGeometry,
} from '@/entities/gallery/ui/gallery-scene-parts';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  GALLERY_ROOM,
  type GalleryInteriorProps,
} from '@/widgets/gallery-room/model/gallery-room-layout';
import {
  createPlanksDraw,
  createPlasterDraw,
  createWainscotDraw,
  drawDayView,
  drawOpenBook,
  drawSunPatch,
} from '@/widgets/gallery-room/model/room-textures';
import { RoomSurfaces } from '@/widgets/gallery-room/ui/interior/room-surfaces';

const COLORS = {
  leaf: '#3f7f6b',
  marigold: '#e9ad3c',
  navy: '#3d6ea5',
  tomato: '#d9573f',
  white: '#fbf8ee',
  wood: '#c99a66',
  woodDark: '#a5764a',
} as const;

const BOOK_COLORS = ['#d9573f', '#e9ad3c', '#3f7f6b', '#3d6ea5', '#f0d9b0', '#8fbfb5', '#b76a86'];
const drawFloor = createPlanksDraw(['#d9ae79', '#cfa26b', '#dfb887', '#c99a66'], '#9b7146');
const drawWall = createPlasterDraw('#cfe6e1', '#9cc6bf');
const drawWainscot = createWainscotDraw('#f5f1e4', '#b5ab92');
const WINDOW = { height: 3.1, width: 2.3, y: 1.08 } as const;
const SIDE_FURNITURE_GAP = 4.1;
const SHELF = { depth: 0.36, rows: 5, rowHeight: 0.54, width: 2.5 } as const;

/**
 * 창에서 바닥으로 비스듬히 드는 빛줄기입니다. 바닥에 가까울수록 옅어집니다.
 */
const SunShaft = ({ z }: { z: number }) => {
  const x = -GALLERY_ROOM.halfWidth + 0.1;
  const geometry = useMemo(() => {
    const shaft = new BufferGeometry();
    const bright = [1, 0.9, 0.66];
    const faint = [0.12, 0.1, 0.07];

    shaft.setAttribute(
      'position',
      new Float32BufferAttribute(
        [x, 4, 0, x, WINDOW.y, 0, x + 1.7, 0.04, 0.35, x + 4.3, 0.04, 0.35],
        3,
      ),
    );
    shaft.setAttribute(
      'color',
      new Float32BufferAttribute([...bright, ...bright, ...faint, ...faint], 3),
    );
    shaft.setIndex([0, 1, 2, 0, 2, 3]);

    return shaft;
  }, [x]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return [-0.8, -0.25, 0.3, 0.85].map(offset => (
    <mesh geometry={geometry} key={offset} position={[0, 0, z + offset]} raycast={() => null}>
      <meshBasicMaterial
        blending={AdditiveBlending}
        depthWrite={false}
        opacity={0.05}
        side={DoubleSide}
        transparent
        vertexColors
      />
    </mesh>
  ));
};

/**
 * 햇빛이 드는 아치창과 창가 자리입니다.
 */
const ArchedWindow = ({ z }: { z: number }) => {
  const view = useCanvasTexture(drawDayView, 384, 512);
  const sunPatch = useCanvasTexture(drawSunPatch, 256, 384);
  const glass = useArchGeometry(WINDOW.width, WINDOW.height);
  const casing = useArchGeometry(WINDOW.width + 0.3, WINDOW.height + 0.15);
  const { halfWidth } = GALLERY_ROOM;

  return (
    <>
      <group position={[-halfWidth, WINDOW.y, z]} rotation-y={Math.PI / 2}>
        <mesh geometry={casing} position={[0, 0, 0.03]}>
          <meshLambertMaterial color={COLORS.white} />
        </mesh>
        <mesh geometry={glass} position={[0, 0, 0.045]}>
          <meshBasicMaterial map={view} toneMapped={false} />
        </mesh>
        <Box
          args={[0.07, WINDOW.height, 0.07]}
          color={COLORS.white}
          position={[0, WINDOW.height / 2, 0.07]}
        />
        {[0.95, 1.9].map(y => (
          <Box
            args={[WINDOW.width, 0.07, 0.07]}
            color={COLORS.white}
            key={y}
            position={[0, y, 0.07]}
          />
        ))}
        <Box
          args={[WINDOW.width + 0.4, 0.08, 0.16]}
          color={COLORS.wood}
          position={[0, -0.04, 0.08]}
        />
      </group>
      <group position={[-halfWidth + 0.36, 0, z]}>
        <Box args={[0.7, 0.42, 2.7]} color={COLORS.wood} position={[0, 0.21, 0]} />
        <Box args={[0.66, 0.14, 2.6]} color={COLORS.marigold} position={[0, 0.49, 0]} />
        <Box
          args={[0.16, 0.36, 0.5]}
          color={COLORS.tomato}
          position={[0.06, 0.73, -0.85]}
          rotation={[0, 0, 0.28]}
        />
        <Box
          args={[0.16, 0.34, 0.46]}
          color={COLORS.navy}
          position={[0.06, 0.72, 0.85]}
          rotation={[0, 0, 0.24]}
        />
      </group>
      <SunShaft z={z} />
      <ContactShadow opacity={0.26} position={[-halfWidth + 0.45, z]} size={[1.6, 3.5]} />
      <LightPatch
        color="#ffe9b0"
        opacity={0.34}
        position={[-halfWidth + 3.1, 0.03, z + 0.4]}
        rotation={[-Math.PI / 2, 0, 0.2]}
        size={[2.7, 3.3]}
        texture={sunPatch}
      />
    </>
  );
};

/**
 * 책과 표지가 보이게 세운 그림책이 있는 책장입니다.
 */
const Bookcase = ({ z }: { z: number }) => {
  const height = SHELF.rows * SHELF.rowHeight + 0.08;
  const books = useMemo(
    () =>
      Array.from({ length: SHELF.rows }, (_, row) => row)
        .filter(row => row !== 2)
        .flatMap(row =>
          createBookRow({
            colors: BOOK_COLORS,
            depth: SHELF.depth,
            seed: row + 3,
            shelfY: row * SHELF.rowHeight + 0.06,
            width: SHELF.width - 0.16,
          }),
        ),
    [],
  );
  const { halfWidth } = GALLERY_ROOM;

  return (
    <>
      <group position={[halfWidth - SHELF.depth / 2 - 0.02, 0, z]} rotation-y={-Math.PI / 2}>
        <Box
          args={[SHELF.width, height, 0.04]}
          color="#e7dcc2"
          position={[0, height / 2, -SHELF.depth / 2]}
        />
        {[-1, 1].map(side => (
          <Box
            args={[0.07, height + 0.1, SHELF.depth]}
            color={COLORS.wood}
            key={side}
            position={[(side * SHELF.width) / 2, height / 2, 0]}
          />
        ))}
        {Array.from({ length: SHELF.rows + 1 }, (_, row) => (
          <Box
            args={[SHELF.width, 0.06, SHELF.depth]}
            color={COLORS.wood}
            key={row}
            position={[0, row * SHELF.rowHeight + 0.03, 0]}
          />
        ))}
        <InstancedBoxes items={books} />
        {[COLORS.tomato, COLORS.marigold, COLORS.leaf, COLORS.navy].map((color, index) => (
          <group
            key={color}
            position={[-0.86 + index * 0.575, 2 * SHELF.rowHeight + 0.27, 0.06]}
            rotation-x={-0.16}
          >
            <Box args={[0.42, 0.4, 0.03]} color={color} position={[0, 0, 0]} />
            <mesh position={[0, 0.04, 0.02]}>
              <circleGeometry args={[0.1, 24]} />
              <meshLambertMaterial color={COLORS.white} />
            </mesh>
          </group>
        ))}
        <mesh castShadow position={[0.75, height + 0.24, 0]}>
          <sphereGeometry args={[0.2, 24, 16]} />
          <meshLambertMaterial color="#6fb3c9" />
        </mesh>
        <Box args={[0.06, 0.1, 0.06]} color={COLORS.woodDark} position={[0.75, height + 0.03, 0]} />
        <Box args={[0.42, 0.06, 0.3]} color={COLORS.tomato} position={[-0.6, height + 0.04, 0]} />
        <Box args={[0.36, 0.06, 0.27]} color={COLORS.leaf} position={[-0.58, height + 0.1, 0]} />
      </group>
      <ContactShadow opacity={0.3} position={[halfWidth - 0.3, z]} size={[1.5, 3.3]} />
    </>
  );
};

/**
 * 펼친 그림책을 올려둔 낮은 탁자와 의자입니다.
 */
const ReadingTable = ({ z }: { z: number }) => {
  const book = useCanvasTexture(drawOpenBook, 384, 240);

  return (
    <>
      <mesh position={[0, 0.015, z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.9, 48]} />
        <meshLambertMaterial color={COLORS.marigold} />
      </mesh>
      <mesh position={[0, 0.018, z]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.42, 1.56, 48]} />
        <meshLambertMaterial color={COLORS.white} />
      </mesh>
      <ContactShadow opacity={0.3} position={[0, z]} size={[2.2, 2.2]} />
      <mesh castShadow position={[0, 0.46, z]}>
        <cylinderGeometry args={[0.68, 0.66, 0.07, 40]} />
        <meshLambertMaterial color={COLORS.wood} />
      </mesh>
      <mesh castShadow position={[0, 0.22, z]}>
        <cylinderGeometry args={[0.09, 0.16, 0.44, 20]} />
        <meshLambertMaterial color={COLORS.woodDark} />
      </mesh>
      <mesh position={[0, 0.515, z + 0.05]} rotation={[-Math.PI / 2, 0, 0.16]}>
        <planeGeometry args={[0.74, 0.46]} />
        <meshLambertMaterial map={book} />
      </mesh>
      {[
        [-1.12, 0.25, COLORS.tomato],
        [1.1, -0.1, COLORS.leaf],
      ].map(([x, dz, color]) => (
        <group key={color} position={[Number(x), 0, z + Number(dz)]}>
          <mesh castShadow position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.09, 28]} />
            <meshLambertMaterial color={color as string} />
          </mesh>
          {[0, 1, 2].map(leg => (
            <mesh
              key={leg}
              position={[
                Math.cos((leg * Math.PI * 2) / 3) * 0.15,
                0.13,
                Math.sin((leg * Math.PI * 2) / 3) * 0.15,
              ]}
            >
              <cylinderGeometry args={[0.025, 0.025, 0.27, 10]} />
              <meshLambertMaterial color={COLORS.woodDark} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
};

/**
 * 표지가 보이게 그림책을 세워둔 벽 선반입니다.
 */
const PictureLedges = ({ z }: { z: number }) => (
  <group position={[GALLERY_ROOM.halfWidth, 0, z]} rotation-y={-Math.PI / 2}>
    {[1.35, 2.2, 3.05].map((y, row) => (
      <React.Fragment key={y}>
        <Box args={[2.9, 0.05, 0.2]} color={COLORS.wood} position={[0, y, 0.1]} />
        <Box args={[2.9, 0.08, 0.03]} color={COLORS.woodDark} position={[0, y + 0.03, 0.2]} />
        {[0, 1, 2, 3, 4].map(column => {
          const index = row * 5 + column;
          const height = 0.46 + ((index * 7) % 4) * 0.045;

          return (
            <group
              key={column}
              position={[-1.14 + column * 0.57, y + height / 2 + 0.02, 0.09]}
              rotation-x={-0.12}
            >
              <Box
                args={[0.44, height, 0.03]}
                color={BOOK_COLORS[(index * 3) % BOOK_COLORS.length]}
                position={[0, 0, 0]}
              />
              <mesh position={[0, 0.03, 0.018]}>
                <circleGeometry args={[0.11, 3 + (index % 4) * 8]} />
                <meshLambertMaterial color={BOOK_COLORS[(index * 3 + 2) % BOOK_COLORS.length]} />
              </mesh>
            </group>
          );
        })}
      </React.Fragment>
    ))}
  </group>
);

/**
 * 천장 들보를 따라 늘어진 가랜드입니다.
 */
const Bunting = ({ z }: { z: number }) => {
  const { halfWidth, height } = GALLERY_ROOM;
  const flagColors = [COLORS.tomato, COLORS.white, COLORS.marigold, COLORS.leaf, COLORS.navy];

  return Array.from({ length: 15 }, (_, index) => {
    const ratio = (index + 0.5) / 15;

    return (
      <mesh
        key={index}
        position={[
          -halfWidth + 0.2 + ratio * (halfWidth * 2 - 0.4),
          height - 0.42 - Math.sin(ratio * Math.PI) * 0.34,
          z,
        ]}
        rotation-z={Math.PI}
      >
        <circleGeometry args={[0.21, 3, Math.PI / 2]} />
        <meshLambertMaterial color={flagColors[index % flagColors.length]} side={DoubleSide} />
      </mesh>
    );
  });
};

/**
 * 낮의 그림책방입니다.
 */
export const WhimsicalInterior = ({ depth, hasSideFrames }: GalleryInteriorProps) => {
  const { endBayDepth, frontZ, halfWidth, height } = GALLERY_ROOM;
  const length = depth + frontZ;
  const floor = useCanvasTexture(drawFloor, 512, 512);
  const wall = useCanvasTexture(drawWall, 512, 512);
  const wainscot = useCanvasTexture(drawWainscot, 64, 64);
  const bayZ = -depth + endBayDepth / 2;
  const beamCount = Math.max(3, Math.round(length / 3.2));

  return (
    <>
      <hemisphereLight args={['#ffffff', '#fff3df', 2.45]} />
      <KeyLight color="#ffedc4" depth={depth} intensity={1.15} offset={[-5.5, 8, 3]} />
      <RoomSurfaces
        baseColor="#e9e2cf"
        ceilingColor="#f7f5ec"
        depth={depth}
        edgeShade={0.16}
        floor={floor}
        railColor={COLORS.white}
        wainscot={wainscot}
        wainscotHeight={0.74}
        wall={wall}
      />
      {Array.from({ length: beamCount }, (_, index) => (
        <Box
          args={[halfWidth * 2, 0.22, 0.2]}
          castShadow={false}
          color={COLORS.wood}
          key={index}
          position={[0, height - 0.11, frontZ - ((index + 0.5) * length) / beamCount]}
        />
      ))}
      <Bunting z={-depth + endBayDepth + 0.4} />
      <ArchedWindow z={bayZ} />
      <Bookcase z={bayZ} />
      {hasSideFrames ? null : (
        <>
          <ArchedWindow z={bayZ + SIDE_FURNITURE_GAP} />
          <PictureLedges z={bayZ + SIDE_FURNITURE_GAP} />
        </>
      )}
      <ReadingTable z={-depth + 3.4} />
    </>
  );
};
