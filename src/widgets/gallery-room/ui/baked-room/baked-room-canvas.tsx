'use client';

import { Canvas, useThree } from '@react-three/fiber';
import React, { Suspense, useMemo, useState } from 'react';

import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import type { BakedRoom } from '@/widgets/gallery-room/model/create-baked-room';
import { useRoomArtworks } from '@/widgets/gallery-room/model/use-room-artworks';
import {
  BakedRoomRig,
  type BakedRoomRigProps,
} from '@/widgets/gallery-room/ui/baked-room/baked-room-rig';
import {
  BakedDecor,
  RedrawOnReturn,
  type RoomLook,
  useBakedScene,
  useRoomLook,
} from '@/widgets/gallery-room/ui/baked-room/baked-scene';
import { RoomErrorBoundary } from '@/widgets/gallery-room/ui/room-error-boundary';

type BakedRoomCanvasProps = Omit<BakedRoomRigProps, 'room'> & { onReady: () => void };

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
  const room = useBakedScene({ aspects, look, onReady, spec });
  /** 방을 다시 만들면 새 방에는 아직 작품이 없습니다. */
  const [hungRoom, setHungRoom] = useState<BakedRoom | null>(null);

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
            <BakedDecor decor={spec.assets.decor} paths={look.decorPaths} room={room} />
          </Suspense>
        </RoomErrorBoundary>
      ) : null}
    </>
  );
};

/**
 * 빛을 구운 방의 3D 장면입니다. 보조 기술에는 노출하지 않습니다.
 * 같은 작품을 Lo-fi 목록에서 보고 열 수 있고, 방에서는 방향키와 Enter로도 고를 수 있습니다.
 */
export const BakedRoomCanvas = (props: BakedRoomCanvasProps) => {
  const { spec } = props;
  const { camera } = spec;
  const look = useRoomLook(spec);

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
