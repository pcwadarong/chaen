'use client';

import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { KeyLight, TiledPlane } from '@/entities/gallery/ui/gallery-scene-parts';
import { widenFov } from '@/entities/scene/model/scene-bleed';
import { useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import {
  createLobbyLayout,
  LOBBY_CAMERA,
  resolveLobbyDistance,
} from '@/widgets/gallery-lobby/model/lobby-layout';
import { drawCobbles, drawDuskSky } from '@/widgets/gallery-lobby/model/lobby-textures';
import {
  LobbyShop,
  StreetLamp,
  TicketBooth,
  Tree,
} from '@/widgets/gallery-lobby/ui/lobby-buildings';

const CAMERA_DAMPING = 4;
const PARALLAX = { x: 0.5, y: 0.18 } as const;
const CLICK_MAX_DRAG = 8;
const DOOR_DISTANCE = 3.4;
const ENTER_DISTANCE = 0.9;

type LobbyEdges = Parameters<typeof resolveLobbyDistance>[0];

export type LobbyHall = { hallId: GalleryHallId; name: string };

type GalleryLobbyCanvasProps = {
  /** 브라우저 막대 뒤를 채우려고 캔버스의 위와 아래에 더 그린 높이입니다. */
  bleed: number;
  boothText: string;
  halls: LobbyHall[];
  onEnter: (hallId: GalleryHallId) => void;
  reducedMotion: boolean;
};

/**
 * 거리를 바라보다가, 가게를 고르면 문 앞까지 다가가서 들어갑니다.
 */
const LobbyCameraRig = ({
  bleed,
  enteringX,
  onArrive,
  reducedMotion,
  edges,
}: {
  bleed: number;
  enteringX: number | null;
  onArrive: () => void;
  reducedMotion: boolean;
  edges: LobbyEdges;
}) => {
  const camera = useThree(state => state.camera);
  const pointer = useThree(state => state.pointer);
  const size = useThree(state => state.size);
  const hasArrivedRef = useRef(false);
  const isPlacedRef = useRef(false);
  const vectors = useMemo(() => ({ goal: new Vector3(), target: new Vector3() }), []);
  // 구도는 막대에 가리지 않는 높이에 맞추고, 캔버스가 커진 만큼 시야각만 늘립니다.
  const visibleHeight = Math.max(size.height - 2 * bleed, 1);
  const distance = resolveLobbyDistance(edges, size.width / visibleHeight);
  const fov = widenFov(LOBBY_CAMERA.fov, size.height / visibleHeight);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }, [camera, fov]);

  useFrame((_, delta) => {
    const isEntering = enteringX !== null;

    if (isEntering) vectors.goal.set(enteringX, 1.7, DOOR_DISTANCE);
    else {
      vectors.goal.set(
        reducedMotion ? 0 : pointer.x * PARALLAX.x,
        LOBBY_CAMERA.eyeHeight + (reducedMotion ? 0 : pointer.y * PARALLAX.y),
        distance,
      );
    }

    const step =
      reducedMotion || !isPlacedRef.current
        ? 1
        : 1 - Math.exp(-CAMERA_DAMPING * Math.min(delta, 0.1));
    isPlacedRef.current = true;
    camera.position.lerp(vectors.goal, step);
    vectors.target.set(
      camera.position.x * (isEntering ? 1 : 0.25),
      LOBBY_CAMERA.targetY - (isEntering ? 0.6 : 0),
      0,
    );
    camera.lookAt(vectors.target);

    if (
      isEntering &&
      !hasArrivedRef.current &&
      camera.position.distanceTo(vectors.goal) < ENTER_DISTANCE
    ) {
      hasArrivedRef.current = true;
      onArrive();
    }
  });

  return null;
};

/**
 * 하늘, 길, 나무, 가로등입니다.
 */
const Street = ({ span }: { span: number }) => {
  const sky = useCanvasTexture(drawDuskSky, 1530, 640);
  const cobbles = useCanvasTexture(drawCobbles, 256, 256);
  const side = Math.max(span / 2 + 1.6, 5);

  return (
    <>
      <mesh position={[0, 11.4, -26]}>
        <planeGeometry args={[110, 46]} />
        <meshBasicMaterial map={sky} />
      </mesh>
      <mesh position={[0, -0.02, -8]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[120, 36]} />
        <meshLambertMaterial color="#66907f" />
      </mesh>
      <TiledPlane
        height={70}
        map={cobbles}
        position={[0, 0, 34.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        tileHeight={2.6}
        tileWidth={2.6}
        width={110}
      />
      <StreetLamp position={[-side, 1.6]} />
      <StreetLamp position={[side, 1.6]} />
      <Tree position={[-side - 1.5, -1.2]} scale={1.25} />
      <Tree position={[side + 1.4, -0.9]} scale={1.1} />
      <Tree position={[-side - 4, -3]} scale={1.5} />
      <Tree position={[side + 4, -3.4]} scale={1.6} />
      <Tree position={[-1.2, -5.2]} scale={1.3} />
    </>
  );
};

type LobbyStreetSceneProps = GalleryLobbyCanvasProps & {
  enteringHallId: GalleryHallId | null;
  onHover: (isHovered: boolean) => void;
  onSelect: (hallId: GalleryHallId) => void;
};

/**
 * 화면 비율에 맞춰 놓은 거리의 건물과 카메라입니다.
 */
const LobbyStreetScene = ({
  bleed,
  boothText,
  enteringHallId,
  halls,
  onEnter,
  onHover,
  onSelect,
  reducedMotion,
}: LobbyStreetSceneProps) => {
  const isTall = useThree(state => state.size.width < state.size.height - 2 * bleed);
  const layout = useMemo(() => createLobbyLayout(halls.length, isTall), [halls.length, isTall]);
  const enteringIndex = halls.findIndex(({ hallId }) => hallId === enteringHallId);

  return (
    <>
      {/* 그림자를 한 번만 그리므로, 화면을 돌려 배치가 바뀌면 조명을 새로 만듭니다. */}
      <KeyLight
        key={isTall ? 'tall' : 'wide'}
        color="#ffd0ae"
        depth={5}
        intensity={0.9}
        offset={[-6, 8, 9]}
      />
      <LobbyCameraRig
        bleed={bleed}
        enteringX={enteringIndex >= 0 ? layout.shopXs[enteringIndex] : null}
        onArrive={() => {
          if (enteringHallId) onEnter(enteringHallId);
        }}
        reducedMotion={reducedMotion}
        edges={layout.edges}
      />
      <Street span={layout.span} />
      <group position={[layout.booth.x, 0, layout.booth.z]}>
        <TicketBooth text={boothText} />
      </group>
      {halls.map(({ hallId, name }, index) => (
        <group
          key={hallId}
          onClick={(event: ThreeEvent<MouseEvent>) => {
            if (event.delta > CLICK_MAX_DRAG) return;
            event.stopPropagation();
            onSelect(hallId);
          }}
          onPointerOut={() => onHover(false)}
          onPointerOver={() => onHover(true)}
          position={[layout.shopXs[index], 0, 0]}
        >
          <LobbyShop hallId={hallId} index={index} isInstant={reducedMotion} name={name} />
        </group>
      ))}
    </>
  );
};

/**
 * 갤러리 거리의 3D 장면입니다. 같은 동작을 하는 링크가 바깥에 있어 보조 기술에는 노출하지 않습니다.
 */
export const GalleryLobbyCanvas = ({
  bleed,
  boothText,
  halls,
  onEnter,
  reducedMotion,
}: GalleryLobbyCanvasProps) => {
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const [enteringHallId, setEnteringHallId] = useState<GalleryHallId | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);
  useEffect(
    () => () => {
      if (canvasElement) canvasElement.style.cursor = '';
    },
    [canvasElement],
  );

  /**
   * 가게 위에 있을 때만 손 모양 커서를 보여줍니다.
   */
  const setCursor = (cursor: string) => {
    if (canvasElement) canvasElement.style.cursor = cursor;
  };

  return (
    <Canvas
      aria-hidden="true"
      camera={{ far: 120, fov: LOBBY_CAMERA.fov, near: 0.1 }}
      dpr={[1, 1.75]}
      flat
      frameloop={frameloop}
      onCreated={({ gl }) => setCanvasElement(gl.domElement)}
      shadows
    >
      <color args={['#28336b']} attach="background" />
      <hemisphereLight args={['#c9c8f2', '#a5849a', 1.9]} />
      <LobbyStreetScene
        bleed={bleed}
        boothText={boothText}
        enteringHallId={enteringHallId}
        halls={halls}
        onEnter={onEnter}
        onHover={isHovered => setCursor(isHovered ? 'pointer' : '')}
        onSelect={setEnteringHallId}
        reducedMotion={reducedMotion}
      />
    </Canvas>
  );
};
