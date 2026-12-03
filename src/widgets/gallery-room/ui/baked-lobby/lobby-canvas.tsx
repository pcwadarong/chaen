'use client';

import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  Float32BufferAttribute,
  SRGBColorSpace,
  Vector3,
} from 'three';

import { useCanvasVisibilityFrameloop } from '@/shared/lib/three/use-render-when-visible';
import {
  createRopePoints,
  type LobbyDoor,
  type LobbySpec,
  type LobbyTarget,
  type LobbyText,
  resolveLobbyCamera,
  resolveLobbyMaxYaw,
} from '@/widgets/gallery-room/model/lobby';
import type { BakedSceneSpec } from '@/widgets/gallery-room/model/room-spec';
import {
  RedrawOnReturn,
  useBakedScene,
  useRoomLook,
} from '@/widgets/gallery-room/ui/baked-room/baked-scene';
import { RoomErrorBoundary } from '@/widgets/gallery-room/ui/room-error-boundary';

/** 끌어서 돌리는 세기입니다. */
const YAW_PER_PIXEL = 0.0016;
/** 이보다 멀리 끌면 누른 것으로 보지 않습니다. */
const TAP_DISTANCE = 6;
const CAMERA_DAMPING = 6;
const LAMP_DAMPING = 9;
/** 글자를 그리는 캔버스의 높이입니다. 글자판의 높이가 이만큼의 픽셀이 됩니다. */
const TEXT_PIXELS = 160;
const TEXT_FONT = '600 92px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
const FOCUS_COLOR = '#ffd9a0';
const NO_AREAS: Readonly<Record<string, number>> = {};

export type LobbyCanvasProps = {
  /** 관리자가 닫은 관입니다. 그 문은 막힌 판으로 그리고 누를 수 없습니다. */
  closedHallIds: readonly LobbyDoor['hallId'][];
  /** 키보드로 고른 것의 번호입니다. 고르지 않았으면 -1입니다. */
  focusedIndex: number;
  /** 문마다 이름판에 쓸 글자입니다. */
  labels: Readonly<Partial<Record<LobbyDoor['hallId'], string>>>;
  onActivate: (index: number) => void;
  onReady: () => void;
  reducedMotion: boolean;
  spec: LobbySpec;
  targets: readonly LobbyTarget[];
};

/**
 * 글자를 캔버스에 그린 텍스처입니다. 판 색이 있으면 둥근 판 위에 씁니다. 폭은 글자 길이를 따릅니다.
 */
const useTextTexture = (text: string, color: string, plate: string | undefined) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    const measure = canvas.getContext('2d');
    if (!measure) return null;

    measure.font = TEXT_FONT;
    const padding = plate ? TEXT_PIXELS * 0.45 : TEXT_PIXELS * 0.1;
    canvas.width = Math.ceil(measure.measureText(text).width + padding * 2);
    canvas.height = TEXT_PIXELS;
    const context = canvas.getContext('2d');
    if (!context) return null;

    if (plate) {
      context.fillStyle = plate;
      context.beginPath();
      context.roundRect(0, 0, canvas.width, canvas.height, TEXT_PIXELS * 0.18);
      context.fill();
    }
    context.font = TEXT_FONT;
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2 + TEXT_PIXELS * 0.03);

    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 8;

    return result;
  }, [color, plate, text]);

  useEffect(() => () => texture?.dispose(), [texture]);

  return texture;
};

/**
 * 벽에 붙는 글자판입니다. 앱이 그려 언어마다 바뀌고, 구운 빛과 상관없이 또렷합니다.
 */
const TextPlane = ({ text }: { text: LobbyText & { value: string } }) => {
  const { color, height, plate, position, rotationY, value } = text;
  const texture = useTextTexture(value, color, plate);
  if (!texture) return null;

  const aspect = texture.image.width / texture.image.height;

  return (
    <mesh position={position} rotation-y={rotationY}>
      <planeGeometry args={[height * aspect, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} transparent />
    </mesh>
  );
};

/**
 * 고른 것을 둘러싸는 선입니다. 키보드로 고를 때 어디를 골랐는지 보입니다.
 */
const FocusOutline = ({
  center,
  height,
  rotationY = 0,
  width,
}: {
  center: readonly [number, number, number];
  height: number;
  rotationY?: number;
  width: number;
}) => {
  const geometry = useMemo(() => {
    const [halfWidth, halfHeight] = [width / 2, height / 2];

    return new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        [
          [-halfWidth, -halfHeight],
          [halfWidth, -halfHeight],
          [halfWidth, halfHeight],
          [-halfWidth, halfHeight],
        ].flatMap(([cornerX, cornerY]) => [cornerX, cornerY, 0]),
        3,
      ),
    );
  }, [height, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <lineLoop geometry={geometry} position={center} rotation-y={rotationY}>
      <lineBasicMaterial color={FOCUS_COLOR} toneMapped={false} />
    </lineLoop>
  );
};

/**
 * 들어갈 수 없는 문 앞의 줄입니다. 기둥 둘과, 그 꼭대기를 잇는 처진 줄입니다.
 */
const Rope = ({ door, rope }: { door: LobbyDoor; rope: LobbySpec['rope'] }) => {
  const { posts, rope: points } = useMemo(() => createRopePoints(door, rope), [door, rope]);
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map(point => new Vector3(...point))),
    [points],
  );

  return (
    <group>
      {posts.map(([x, y, z]) => (
        <group key={x}>
          <mesh position={[x, y + rope.postHeight / 2, z]}>
            <cylinderGeometry args={[0.025, 0.025, rope.postHeight, 12]} />
            <meshBasicMaterial color={rope.postColor} />
          </mesh>
          <mesh position={[x, y + 0.015, z]}>
            <cylinderGeometry args={[0.13, 0.15, 0.03, 20]} />
            <meshBasicMaterial color={rope.postColor} />
          </mesh>
          <mesh position={[x, y + rope.postHeight, z]}>
            <sphereGeometry args={[0.045, 12, 8]} />
            <meshBasicMaterial color={rope.postColor} />
          </mesh>
        </group>
      ))}
      <mesh>
        <tubeGeometry args={[curve, 32, 0.022, 8, false]} />
        <meshBasicMaterial color={rope.ropeColor} />
      </mesh>
    </group>
  );
};

/**
 * 누를 자리입니다. 보이지 않고, 끌다가 놓은 것은 누른 것으로 보지 않습니다.
 */
const HitArea = ({
  center,
  onActivate,
  rotationY = 0,
  size,
}: {
  center: readonly [number, number, number];
  onActivate: () => void;
  rotationY?: number;
  size: readonly [number, number, number];
}) => {
  const domElement = useThree(state => state.gl.domElement);

  return (
    <mesh
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (event.delta > TAP_DISTANCE) return;
        event.stopPropagation();
        onActivate();
      }}
      onPointerOut={() => {
        domElement.style.cursor = 'grab';
      }}
      onPointerOver={event => {
        event.stopPropagation();
        domElement.style.cursor = 'pointer';
      }}
      position={center}
      rotation-y={rotationY}
    >
      <boxGeometry args={size} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
};

/**
 * 구운 모델이 오기 전, 홀의 자리만 잡아 그리는 바탕입니다. 바닥, 벽, 2층, 계단, 문, 매표소의 덩어리입니다.
 */
const LobbyShellScene = ({ onReady, spec }: { onReady: () => void; spec: LobbySpec }) => {
  const { back, height, mezzanine, stairs, width } = spec.shell;
  const [boothX, boothY, boothZ] = spec.booth.center;
  const [boothWidth, boothHeight, boothDepth] = spec.booth.size;
  const stairRun = stairs.front - mezzanine.front;
  const stairLength = Math.hypot(stairRun, mezzanine.height);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group>
      <mesh position={[0, 0, (back + stairs.front + 2) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[width, stairs.front + 2 - back]} />
        <meshBasicMaterial color="#4a4038" />
      </mesh>
      <mesh position={[0, height / 2, back]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#d8cbb6" />
      </mesh>
      <mesh position={[0, mezzanine.height - 0.15, (back + mezzanine.front) / 2]}>
        <boxGeometry args={[width, 0.3, mezzanine.front - back]} />
        <meshBasicMaterial color="#8b6a4c" />
      </mesh>
      <mesh
        position={[0, mezzanine.height / 2, (mezzanine.front + stairs.front) / 2]}
        rotation-x={Math.atan2(mezzanine.height, stairRun)}
      >
        <boxGeometry args={[stairs.width, 0.2, stairLength]} />
        <meshBasicMaterial color="#a07c58" />
      </mesh>
      {spec.doors.map(({ bottom: [x, y, z], hallId, height: doorHeight, width: doorWidth }) => (
        <mesh key={hallId} position={[x, y + doorHeight / 2, z + 0.01]}>
          <planeGeometry args={[doorWidth, doorHeight]} />
          <meshBasicMaterial color="#0d0d10" side={DoubleSide} />
        </mesh>
      ))}
      <mesh position={[boothX, boothY, boothZ]} rotation-y={spec.booth.rotationY}>
        <boxGeometry args={[boothWidth, boothHeight, boothDepth]} />
        <meshBasicMaterial color="#6f5a74" />
      </mesh>
    </group>
  );
};

/**
 * 구운 로비입니다. 작품을 걸지 않아 장면만 그리고, 매표소 램프와 계단 기둥 등을 눌러 켜고 끕니다.
 * 켜 둔 등은 그 때의 세기까지 밝아집니다.
 */
const BakedLobbyScene = ({
  onReady,
  reducedMotion,
  scene,
}: {
  onReady: () => void;
  reducedMotion: boolean;
  scene: BakedSceneSpec;
}) => {
  const invalidate = useThree(state => state.invalidate);
  const look = useRoomLook(scene);
  const room = useBakedScene({ aspects: NO_AREAS, look, onReady, spec: scene });
  const [isLampOn, setIsLampOn] = useState(true);

  useEffect(() => {
    invalidate();
  }, [invalidate, isLampOn]);

  useFrame((_, delta) => {
    const goal = isLampOn ? room.lampLevel : 0;
    const lamps = room.uniforms.lamps.value;
    const step = reducedMotion ? 1 : 1 - Math.exp(-LAMP_DAMPING * Math.min(delta, 0.1));
    lamps.x += (goal - lamps.x) * step;
    lamps.y = lamps.x;
    room.switches.forEach(({ material, off, on }) =>
      material.color.lerpColors(off, on, lamps.x / room.lampLevel),
    );
    if (Math.abs(goal - lamps.x) > 0.002) invalidate();
  });

  return (
    <primitive
      dispose={null}
      object={room.group}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (event.delta > TAP_DISTANCE || !event.object.userData.lamp) return;
        event.stopPropagation();
        setIsLampOn(on => !on);
      }}
    />
  );
};

/**
 * 고른 것이 바뀌면 한 프레임을 그립니다. 멈춰 있는 장면은 스스로 다시 그리지 않습니다.
 */
const RedrawOnChange = ({ value }: { value: unknown }) => {
  const invalidate = useThree(state => state.invalidate);

  useEffect(() => {
    invalidate();
  }, [invalidate, value]);

  return null;
};

/**
 * 거의 수평으로 홀을 바라봅니다. 끌면 좌우로 조금 돌고, 손을 떼면 그 자리에 멈춥니다.
 */
const LobbyRig = ({ reducedMotion, spec }: { reducedMotion: boolean; spec: LobbySpec }) => {
  const camera = useThree(state => state.camera);
  const domElement = useThree(state => state.gl.domElement);
  const invalidate = useThree(state => state.invalidate);
  const size = useThree(state => state.size);
  const yawRef = useRef({ goal: 0, now: 0, isPlaced: false });
  const aspect = size.width / Math.max(size.height, 1);

  const maxYaw = resolveLobbyMaxYaw(spec.camera, aspect);

  useEffect(() => {
    let drag: { pointerId: number; x: number } | null = null;
    yawRef.current.goal = Math.min(maxYaw, Math.max(-maxYaw, yawRef.current.goal));

    /** 누르기 시작한 손가락을 기억합니다. */
    const handleDown = (event: PointerEvent) => {
      if (drag) return;
      drag = { pointerId: event.pointerId, x: event.clientX };
      domElement.style.cursor = 'grabbing';
    };
    /** 끄는 만큼 돕니다. */
    const handleMove = (event: PointerEvent) => {
      if (drag?.pointerId !== event.pointerId) return;
      const yaw = yawRef.current;
      // 장면을 손으로 잡아 끄는 느낌입니다. 오른쪽으로 끌면 장면이 따라와 왼쪽이 보입니다.
      yaw.goal = Math.min(
        maxYaw,
        Math.max(-maxYaw, yaw.goal + (event.clientX - drag.x) * YAW_PER_PIXEL),
      );
      drag.x = event.clientX;
      invalidate();
    };
    /** 손을 뗍니다. */
    const handleUp = (event: PointerEvent) => {
      if (drag?.pointerId !== event.pointerId) return;
      drag = null;
      domElement.style.cursor = 'grab';
    };

    domElement.style.cursor = 'grab';
    domElement.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);

    return () => {
      domElement.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [domElement, invalidate, maxYaw]);

  useEffect(() => {
    invalidate();
  }, [aspect, invalidate]);

  useFrame((_, delta) => {
    const yaw = yawRef.current;
    const step =
      reducedMotion || !yaw.isPlaced ? 1 : 1 - Math.exp(-CAMERA_DAMPING * Math.min(delta, 0.1));
    yaw.isPlaced = true;
    yaw.now += (yaw.goal - yaw.now) * step;

    const { position, target } = resolveLobbyCamera(spec.camera, aspect, yaw.now);
    camera.position.set(...position);
    camera.lookAt(...target);
    if (Math.abs(yaw.goal - yaw.now) > 0.0002) invalidate();
  });

  return null;
};

/**
 * 갤러리 로비의 3D 장면입니다. 보조 기술에는 노출하지 않고, 같은 것을 바깥의 버튼과 키보드로 고릅니다.
 */
export const LobbyCanvas = ({
  closedHallIds,
  focusedIndex,
  labels,
  onActivate,
  onReady,
  reducedMotion,
  spec,
  targets,
}: LobbyCanvasProps) => {
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const frameloop = useCanvasVisibilityFrameloop(canvasElement);
  const { booth, camera } = spec;
  const focused = targets[focusedIndex];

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
      <color args={[spec.background]} attach="background" />
      <RedrawOnReturn frameloop={frameloop} />
      <RedrawOnChange value={focusedIndex} />
      <LobbyRig reducedMotion={reducedMotion} spec={spec} />
      {spec.scene ? (
        <RoomErrorBoundary fallback={<LobbyShellScene onReady={onReady} spec={spec} />}>
          <Suspense fallback={null}>
            <BakedLobbyScene onReady={onReady} reducedMotion={reducedMotion} scene={spec.scene} />
          </Suspense>
        </RoomErrorBoundary>
      ) : (
        <LobbyShellScene onReady={onReady} spec={spec} />
      )}
      {targets.map((target, index) => {
        if (target.kind === 'booth') {
          return (
            <HitArea
              center={booth.center}
              key="booth"
              onActivate={() => onActivate(index)}
              rotationY={booth.rotationY}
              size={booth.size}
            />
          );
        }
        const { door, isOpen } = target;
        const [x, y, z] = door.bottom;

        return (
          <group key={door.hallId}>
            <HitArea
              center={[x, y + door.height / 2, z + spec.rope.offset / 2]}
              onActivate={() => onActivate(index)}
              size={[door.width, door.height, spec.rope.offset + 0.1]}
            />
            {isOpen ? null : <Rope door={door} rope={spec.rope} />}
            <TextPlane text={{ ...door.label, value: labels[door.hallId] ?? door.number }} />
          </group>
        );
      })}
      {spec.doors
        .filter(({ hallId }) => closedHallIds.includes(hallId))
        .map(door => (
          <group key={door.hallId}>
            <mesh
              position={[door.bottom[0], door.bottom[1] + door.height / 2, door.bottom[2] + 0.02]}
            >
              <planeGeometry args={[door.width, door.height]} />
              <meshBasicMaterial color={spec.closedDoor.color} />
            </mesh>
            <TextPlane text={{ ...door.label, value: labels[door.hallId] ?? door.number }} />
          </group>
        ))}
      <TextPlane text={{ ...booth.sign, value: booth.sign.text }} />
      <TextPlane text={{ ...spec.sign, value: spec.sign.text }} />
      {focused?.kind === 'door' ? (
        <FocusOutline
          center={[
            focused.door.bottom[0],
            focused.door.bottom[1] + focused.door.height / 2,
            focused.door.bottom[2] + 0.03,
          ]}
          height={focused.door.height + 0.1}
          width={focused.door.width + 0.1}
        />
      ) : null}
      {focused?.kind === 'booth' ? (
        <FocusOutline
          center={[
            booth.center[0] + Math.sin(booth.rotationY) * (booth.size[2] / 2 + 0.02),
            booth.center[1],
            booth.center[2] + Math.cos(booth.rotationY) * (booth.size[2] / 2 + 0.02),
          ]}
          height={booth.size[1] + 0.1}
          rotationY={booth.rotationY}
          width={booth.size[0] + 0.1}
        />
      ) : null}
    </Canvas>
  );
};
