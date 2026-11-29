'use client';

import React, { useMemo } from 'react';

import { drawContactShadow } from '@/entities/gallery/lib/scene-textures';
import {
  Box,
  ContactShadow,
  createBookRow,
  InstancedBoxes,
  KeyLight,
  LightPatch,
  Picture,
} from '@/entities/gallery/ui/gallery-scene-parts';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  GALLERY_ROOM,
  type GalleryInteriorProps,
} from '@/widgets/gallery-room/model/gallery-room-layout';
import {
  createPlanksDraw,
  createPlasterDraw,
  createStoryboardDraw,
  drawDeadlineCalendar,
  drawNightView,
  drawTabletScreen,
} from '@/widgets/gallery-room/model/room-textures';
import { RoomSurfaces } from '@/widgets/gallery-room/ui/interior/room-surfaces';

const COLORS = {
  blueline: '#7fa9dc',
  brass: '#c79a4b',
  desk: '#7a5240',
  metal: '#1d1c2a',
  paper: '#f4f1ea',
  proof: '#e8493f',
  sill: '#2a2844',
} as const;

const drawFloor = createPlanksDraw(['#80604f', '#745546', '#8a6957', '#6c4e40'], '#4a352b');
const drawWall = createPlasterDraw('#5b5994', '#3f3c70');
const STORYBOARD_DRAWS = [3, 8, 15, 22].map(createStoryboardDraw);
const COMIC_COLORS = ['#e8493f', '#f0c04f', '#4d7bb8', '#3a3848', '#e6e0d2', '#8c5aa3'];
const SIDE_FURNITURE_GAP = 4.1;
const WINDOW = { height: 2.3, width: 3.2, y: 1.15 } as const;

/**
 * 밤의 도시가 보이는 넓은 창입니다.
 */
const CityWindow = ({ z }: { z: number }) => {
  const view = useCanvasTexture(drawNightView, 640, 460);
  const glow = useCanvasTexture(drawContactShadow, 128, 128);
  const { halfWidth } = GALLERY_ROOM;

  return (
    <>
      <group position={[-halfWidth, WINDOW.y + WINDOW.height / 2, z]} rotation-y={Math.PI / 2}>
        <Box
          args={[WINDOW.width + 0.2, WINDOW.height + 0.2, 0.06]}
          color={COLORS.metal}
          position={[0, 0, 0.02]}
        />
        <Picture position={[0, 0, 0.06]} size={[WINDOW.width, WINDOW.height]} texture={view} />
        {[-WINDOW.width / 6, WINDOW.width / 6].map(x => (
          <Box
            args={[0.05, WINDOW.height, 0.05]}
            color={COLORS.metal}
            key={x}
            position={[x, 0, 0.08]}
          />
        ))}
        <Box
          args={[WINDOW.width + 0.5, 0.08, 0.4]}
          color={COLORS.sill}
          position={[0, -WINDOW.height / 2 - 0.1, 0.2]}
        />
        {[0, 1, 2].map(index => (
          <Box
            args={[0.46, 0.06, 0.28]}
            color={COMIC_COLORS[index]}
            key={index}
            position={[0.9 + index * 0.02, -WINDOW.height / 2 - 0.03 + index * 0.06, 0.22]}
          />
        ))}
      </group>
      <LightPatch
        color="#6f80d8"
        opacity={0.3}
        position={[-halfWidth + 2, 0.03, z]}
        rotation={[-Math.PI / 2, 0, 0]}
        size={[4.6, 5]}
        texture={glow}
      />
    </>
  );
};

/**
 * 콘티와 마감 달력을 붙인 벽입니다.
 */
const StoryboardWall = ({ z }: { z: number }) => {
  const first = useCanvasTexture(STORYBOARD_DRAWS[0], 192, 256);
  const second = useCanvasTexture(STORYBOARD_DRAWS[1], 192, 256);
  const third = useCanvasTexture(STORYBOARD_DRAWS[2], 192, 256);
  const fourth = useCanvasTexture(STORYBOARD_DRAWS[3], 192, 256);
  const calendar = useCanvasTexture(drawDeadlineCalendar, 224, 224);
  const sheets = [
    { texture: first, tilt: 0.03, x: -1.15, y: 0.32 },
    { texture: second, tilt: -0.04, x: -0.5, y: 0.26 },
    { texture: third, tilt: 0.02, x: -1.1, y: -0.46 },
    { texture: fourth, tilt: -0.02, x: -0.44, y: -0.5 },
  ];

  return (
    <group position={[GALLERY_ROOM.halfWidth, 2.55, z]} rotation-y={-Math.PI / 2}>
      <Box args={[3.3, 1.8, 0.05]} color="#9a7350" position={[0, 0, 0.03]} />
      {sheets.map(({ texture, tilt, x, y }) => (
        <group key={x + y} position={[x, y, 0.065]} rotation-z={tilt}>
          <mesh>
            <planeGeometry args={[0.52, 0.7]} />
            <meshLambertMaterial map={texture} />
          </mesh>
          <mesh castShadow position={[0, 0.31, 0.02]}>
            <sphereGeometry args={[0.028, 12, 8]} />
            <meshLambertMaterial color={COLORS.proof} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.75, 0.1, 0.065]} rotation-z={-0.015}>
        <planeGeometry args={[1.02, 1.02]} />
        <meshLambertMaterial map={calendar} />
      </mesh>
      {[
        [0.3, -0.68, '#f3d94e'],
        [0.75, -0.66, '#f59ab5'],
        [1.2, -0.7, '#8fd0a8'],
      ].map(([x, y, color]) => (
        <Box
          args={[0.24, 0.24, 0.01]}
          color={color as string}
          key={x}
          position={[Number(x), Number(y), 0.065]}
          rotation={[0, 0, 0.06]}
        />
      ))}
    </group>
  );
};

/**
 * 액정 태블릿, 스탠드, 원고 더미가 놓인 작업대입니다.
 */
const DrawingDesk = ({ z }: { z: number }) => {
  const screen = useCanvasTexture(drawTabletScreen, 320, 208);
  const glow = useCanvasTexture(drawContactShadow, 128, 128);
  const { halfWidth } = GALLERY_ROOM;

  return (
    <>
      <group position={[halfWidth - 0.5, 0, z]} rotation-y={-Math.PI / 2}>
        <Box args={[3.1, 0.07, 0.92]} color={COLORS.desk} position={[0, 0.78, 0]} />
        {[-1.4, 1.4].map(x => (
          <Box args={[0.08, 0.76, 0.8]} color={COLORS.metal} key={x} position={[x, 0.38, 0]} />
        ))}
        <group position={[-0.15, 1.02, 0.02]} rotation-x={-0.62}>
          <Box args={[1.12, 0.74, 0.05]} color={COLORS.metal} position={[0, 0, 0]} />
          <Picture position={[0, 0, 0.03]} size={[1.02, 0.64]} texture={screen} />
        </group>
        <Box args={[0.5, 0.16, 0.36]} color={COLORS.paper} position={[-1.1, 0.9, 0.05]} />
        <Box
          args={[0.48, 0.04, 0.35]}
          color={COLORS.blueline}
          position={[-1.1, 1, 0.06]}
          rotation={[0, 0.12, 0]}
        />
        <mesh castShadow position={[0.78, 0.9, 0.16]}>
          <cylinderGeometry args={[0.07, 0.06, 0.17, 20]} />
          <meshLambertMaterial color={COLORS.proof} />
        </mesh>
        <group position={[1.15, 0.82, -0.12]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.15, 0.17, 0.04, 24]} />
            <meshLambertMaterial color={COLORS.brass} />
          </mesh>
          <Box
            args={[0.035, 0.66, 0.035]}
            color={COLORS.brass}
            position={[0.06, 0.32, 0]}
            rotation={[0, 0, -0.18]}
          />
          <Box
            args={[0.035, 0.6, 0.035]}
            color={COLORS.brass}
            position={[-0.1, 0.78, 0.04]}
            rotation={[0, 0, 0.88]}
          />
          <mesh castShadow position={[-0.36, 0.86, 0.06]} rotation-z={-0.5}>
            <coneGeometry args={[0.2, 0.24, 28, 1, true]} />
            <meshLambertMaterial color={COLORS.brass} side={2} />
          </mesh>
          <mesh castShadow position={[-0.4, 0.8, 0.06]}>
            <sphereGeometry args={[0.07, 16, 12]} />
            <meshBasicMaterial color="#fff0c8" toneMapped={false} />
          </mesh>
        </group>
        <LightPatch
          color="#ffc877"
          opacity={0.5}
          position={[0.6, 0.822, 0.06]}
          rotation={[-Math.PI / 2, 0, 0]}
          size={[1.9, 0.9]}
          texture={glow}
        />
        <Box args={[0.56, 0.09, 0.52]} color="#39375c" position={[-0.1, 0.48, 1.05]} />
        <Box args={[0.54, 0.62, 0.08]} color="#39375c" position={[-0.1, 0.88, 1.32]} />
        <Box args={[0.07, 0.44, 0.07]} color={COLORS.metal} position={[-0.1, 0.22, 1.05]} />
      </group>
      <pointLight
        color="#ffc27a"
        decay={1.6}
        distance={7}
        intensity={7}
        position={[halfWidth - 0.9, 1.7, z + 0.7]}
      />
      <ContactShadow opacity={0.5} position={[halfWidth - 0.6, z]} size={[2.2, 4]} />
    </>
  );
};

/**
 * 단행본을 꽂아둔 철제 책장입니다.
 */
const ComicShelf = ({ z }: { z: number }) => {
  const books = useMemo(
    () =>
      [0.12, 0.82, 1.52].flatMap((shelfY, row) =>
        createBookRow({ colors: COMIC_COLORS, depth: 0.3, seed: row + 31, shelfY, width: 2.7 }),
      ),
    [],
  );

  return (
    <>
      <group position={[GALLERY_ROOM.halfWidth - 0.22, 0, z]} rotation-y={-Math.PI / 2}>
        {[0.09, 0.79, 1.49, 2.19].map(y => (
          <Box args={[2.9, 0.05, 0.38]} color={COLORS.metal} key={y} position={[0, y, 0]} />
        ))}
        {[-1.43, 1.43].map(x => (
          <Box args={[0.05, 2.2, 0.38]} color={COLORS.metal} key={x} position={[x, 1.1, 0]} />
        ))}
        <InstancedBoxes items={books} />
        <Box args={[0.6, 0.34, 0.34]} color="#b5885a" position={[-0.8, 2.39, 0]} />
        <Box args={[0.42, 0.24, 0.3]} color="#a97c50" position={[0.5, 2.34, 0]} />
      </group>
      <ContactShadow opacity={0.5} position={[GALLERY_ROOM.halfWidth - 0.3, z]} size={[1.5, 3.8]} />
    </>
  );
};

/**
 * 행사에 가져갈 책 상자입니다.
 */
const BookBoxes = ({ z }: { z: number }) => {
  const books = useMemo(
    () => createBookRow({ colors: COMIC_COLORS, depth: 0.4, seed: 12, shelfY: 0.14, width: 0.62 }),
    [],
  );

  return (
    <group position={[-GALLERY_ROOM.halfWidth + 0.75, 0, z]}>
      <ContactShadow opacity={0.5} position={[0, 0.1]} size={[1.8, 1.8]} />
      <Box args={[0.72, 0.36, 0.52]} color="#a97c50" position={[0, 0.18, 0]} />
      <InstancedBoxes items={books} />
      <Box
        args={[0.66, 0.4, 0.5]}
        color="#b5885a"
        position={[0.08, 0.2, 0.72]}
        rotation={[0, 0.18, 0]}
      />
      <Box
        args={[0.67, 0.02, 0.07]}
        color="#e0c48f"
        position={[0.08, 0.405, 0.72]}
        rotation={[0, 0.18, 0]}
      />
    </group>
  );
};

/**
 * 밤의 작업실입니다.
 */
export const CommercialInterior = ({ depth, hasSideFrames }: GalleryInteriorProps) => {
  const { endBayDepth, frontZ, halfWidth, height } = GALLERY_ROOM;
  const length = depth + frontZ;
  const floor = useCanvasTexture(drawFloor, 512, 512);
  const wall = useCanvasTexture(drawWall, 512, 512);
  const bayZ = -depth + endBayDepth / 2;

  return (
    <>
      <hemisphereLight args={['#dcdfff', '#a8929f', 1.8]} />
      <KeyLight color="#ffd9b0" depth={depth} intensity={0.8} offset={[3, 8, 5]} />
      <pointLight
        color="#ffdcae"
        decay={1.5}
        distance={11}
        intensity={8}
        position={[0, height - 0.9, -depth + 3.2]}
      />
      <RoomSurfaces
        baseColor="#2a2844"
        ceilingColor="#454378"
        depth={depth}
        edgeShade={0.42}
        floor={floor}
        railColor="#37355f"
        wainscot={null}
        wainscotHeight={0}
        wall={wall}
      />
      <mesh position={[0, 0.015, -depth + 3.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.6, 3.4]} />
        <meshLambertMaterial color="#8f3b45" />
      </mesh>
      <mesh position={[0, 0.018, -depth + 3.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.1, 2.9]} />
        <meshLambertMaterial color="#a5474f" />
      </mesh>
      {[-2.2, 2.2].map(x => (
        <Box
          args={[0.06, 0.06, length - 1]}
          castShadow={false}
          color={COLORS.metal}
          key={x}
          position={[x, height - 0.14, frontZ - length / 2]}
        />
      ))}
      {[-3, -1, 1, 3].map(x => (
        <mesh key={x} position={[x * 0.9, height - 0.34, -depth + 2]} rotation-x={-0.6}>
          <cylinderGeometry args={[0.07, 0.11, 0.28, 18]} />
          <meshLambertMaterial color={COLORS.metal} />
        </mesh>
      ))}
      <CityWindow z={bayZ} />
      <StoryboardWall z={bayZ} />
      <DrawingDesk z={bayZ} />
      <BookBoxes z={bayZ + 1.2} />
      {hasSideFrames ? null : (
        <>
          <CityWindow z={bayZ + SIDE_FURNITURE_GAP} />
          <ComicShelf z={bayZ + SIDE_FURNITURE_GAP} />
        </>
      )}
      <Box
        args={[halfWidth * 2, 0.06, 0.06]}
        castShadow={false}
        color={COLORS.metal}
        position={[0, height - 0.2, -depth + 2]}
      />
    </>
  );
};
