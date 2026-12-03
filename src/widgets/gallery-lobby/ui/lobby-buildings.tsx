'use client';

import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import { Color, ExtrudeGeometry, type MeshBasicMaterial, type PointLight, Shape } from 'three';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { Box, ContactShadow } from '@/entities/gallery/ui/gallery-scene-parts';
import { type DrawTexture, useCanvasTexture } from '@/shared/lib/three/use-canvas-texture';
import {
  createSignDraw,
  drawBookWindow,
  drawOfficeWindow,
  drawPhotoWindow,
  drawStudioWindow,
} from '@/widgets/gallery-lobby/model/lobby-textures';

const UNLIT_COLOR = new Color('#3a3658');
const LIT_COLOR = new Color('#ffffff');
const LIGHT_UP_SECONDS = 0.9;
const SHOP_LIGHT_INTENSITY = 9;

/**
 * 창과 그 앞을 비추는 빛이 함께 켜집니다. 코드를 낸 뒤 가게가 열렸음을 알리는 장면입니다.
 */
const LitWindow = ({
  delay,
  draw,
  isInstant,
  position,
  size,
}: {
  delay: number;
  draw: DrawTexture;
  isInstant: boolean;
  position: [number, number, number];
  size: [number, number];
}) => {
  const texture = useCanvasTexture(draw, 320, 256);
  const materialRef = useRef<MeshBasicMaterial>(null);
  const lightRef = useRef<PointLight>(null);
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    if (!materialRef.current || !lightRef.current) return;
    if (elapsedRef.current > delay + LIGHT_UP_SECONDS) return;

    elapsedRef.current += Math.min(delta, 0.1);
    const progress = isInstant
      ? 1
      : Math.min(1, Math.max(0, (elapsedRef.current - delay) / LIGHT_UP_SECONDS));
    const eased = 1 - (1 - progress) ** 3;
    materialRef.current.color.lerpColors(UNLIT_COLOR, LIT_COLOR, eased);
    lightRef.current.intensity = SHOP_LIGHT_INTENSITY * eased;
  });

  return (
    <>
      <mesh position={position}>
        <planeGeometry args={size} />
        <meshBasicMaterial color={UNLIT_COLOR} map={texture} ref={materialRef} />
      </mesh>
      <pointLight
        color="#ffcf8a"
        decay={1.6}
        distance={7}
        intensity={0}
        position={[position[0], position[1], position[2] + 1.4]}
        ref={lightRef}
      />
    </>
  );
};

/**
 * 가게 이름이 적힌 간판입니다.
 */
const Sign = ({
  background,
  color,
  position,
  size,
  text,
}: {
  background: string;
  color: string;
  position: [number, number, number];
  size: [number, number];
  text: string;
}) => {
  const draw = useMemo(() => createSignDraw(text, background, color), [background, color, text]);
  const texture = useCanvasTexture(draw, 512, Math.round((512 * size[1]) / size[0]));

  return (
    <group position={position}>
      <Box args={[size[0] + 0.1, size[1] + 0.1, 0.1]} color={background} position={[0, 0, 0]} />
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
};

/**
 * 줄무늬 차양입니다.
 */
const Awning = ({
  colors,
  position,
  width,
}: {
  colors: readonly [string, string];
  position: [number, number, number];
  width: number;
}) => {
  const stripes = 9;
  const stripeWidth = width / stripes;

  return (
    <group position={position} rotation-x={0.5}>
      {Array.from({ length: stripes }, (_, index) => (
        <Box
          args={[stripeWidth * 0.995, 0.06, 0.95]}
          color={colors[index % 2]}
          key={index}
          position={[-width / 2 + stripeWidth * (index + 0.5), 0, 0.4]}
        />
      ))}
    </group>
  );
};

/**
 * 앞에서 세모로 보이는 박공지붕입니다.
 */
const GableRoof = ({
  color,
  depth,
  height,
  width,
  y,
}: {
  color: string;
  depth: number;
  height: number;
  width: number;
  y: number;
}) => {
  const geometry = useMemo(() => {
    const shape = new Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(0, height);
    shape.lineTo(-width / 2, 0);

    return new ExtrudeGeometry(shape, { bevelEnabled: false, depth });
  }, [depth, height, width]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh castShadow geometry={geometry} position={[0, y, -depth + 0.2]}>
      <meshLambertMaterial color={color} />
    </mesh>
  );
};

/**
 * 문과 손잡이입니다.
 */
const Door = ({ color, x }: { color: string; x: number }) => (
  <group position={[x, 0, 0]}>
    <Box args={[1.06, 2.1, 0.08]} color="#f4ecda" position={[0, 1.05, 0.02]} />
    <Box args={[0.9, 1.98, 0.1]} color={color} position={[0, 0.99, 0.04]} />
    <mesh position={[0.32, 0.98, 0.12]}>
      <sphereGeometry args={[0.045, 14, 10]} />
      <meshLambertMaterial color="#e2b65c" />
    </mesh>
    <Box args={[1.3, 0.12, 0.6]} color="#8b8499" position={[0, 0.06, 0.32]} />
  </group>
);

type ShopProps = { index: number; isInstant: boolean; name: string };

/**
 * 그림책방의 바깥 모습입니다.
 */
const IllustrationShop = ({ index, isInstant, name }: ShopProps) => (
  <>
    <Box args={[4.4, 3.3, 3]} color="#d3eee7" position={[0, 1.65, -1.5]} />
    <Box args={[4.46, 0.6, 3.06]} color="#f3eee0" position={[0, 0.3, -1.5]} />
    <GableRoof color="#d9573f" depth={3.4} height={1.6} width={5} y={3.28} />
    <mesh position={[0, 4, 0.24]}>
      <circleGeometry args={[0.34, 28]} />
      <meshBasicMaterial color="#ffe0a0" />
    </mesh>
    <mesh position={[0, 4, 0.245]}>
      <ringGeometry args={[0.32, 0.4, 28]} />
      <meshLambertMaterial color="#f3eee0" />
    </mesh>
    <Box args={[2.36, 1.6, 0.1]} color="#f3eee0" position={[-0.8, 1.5, 0.03]} />
    <LitWindow
      delay={0.25 + index * 0.4}
      draw={drawBookWindow}
      isInstant={isInstant}
      position={[-0.8, 1.5, 0.09]}
      size={[2.16, 1.4]}
    />
    <Box args={[0.06, 1.4, 0.05]} color="#f3eee0" position={[-0.8, 1.5, 0.11]} />
    <Awning colors={['#e9ad3c', '#fbf8ee']} position={[-0.8, 2.5, 0.1]} width={2.6} />
    <Door color="#3f7f6b" x={1.35} />
    <Sign
      background="#fbf8ee"
      color="#3f5f57"
      position={[0, 2.98, 0.16]}
      size={[2.5, 0.46]}
      text={name}
    />
    <Box args={[2.3, 0.22, 0.3]} color="#a5764a" position={[-0.8, 0.62, 0.2]} />
    {[-1.75, -1.4, -1.05, -0.7, -0.35, 0, 0.15].map((x, flower) => (
      <mesh key={x} position={[x, 0.82 + (flower % 2) * 0.04, 0.22]}>
        <sphereGeometry args={[0.12, 12, 10]} />
        <meshLambertMaterial color={['#e98a9b', '#f2c14e', '#ffffff'][flower % 3]} />
      </mesh>
    ))}
  </>
);

/**
 * 밤의 작업실의 바깥 모습입니다.
 */
const CommercialShop = ({ index, isInstant, name }: ShopProps) => (
  <>
    <Box args={[4.4, 4.5, 3]} color="#4d4b84" position={[0, 2.25, -1.5]} />
    <Box args={[4.6, 0.2, 3.2]} color="#353362" position={[0, 4.55, -1.5]} />
    <Box args={[4.5, 0.12, 0.16]} color="#353362" position={[0, 3.12, 0.06]} />
    <Box args={[2.66, 1.56, 0.1]} color="#1d1c2a" position={[-0.72, 1.45, 0.03]} />
    <LitWindow
      delay={0.25 + index * 0.4}
      draw={drawStudioWindow}
      isInstant={isInstant}
      position={[-0.72, 1.45, 0.09]}
      size={[2.5, 1.4]}
    />
    {[-1.14, -0.3].map(x => (
      <Box args={[0.05, 1.4, 0.05]} color="#1d1c2a" key={x} position={[x, 1.45, 0.11]} />
    ))}
    <Door color="#a3434d" x={1.45} />
    <Sign
      background="#24233a"
      color="#f6d48b"
      position={[-0.2, 2.72, 0.12]}
      size={[2.9, 0.46]}
      text={name}
    />
    {[-1.2, 1.2].map((x, side) => (
      <React.Fragment key={x}>
        <Box args={[0.96, 0.9, 0.08]} color="#353362" position={[x, 3.8, 0.02]} />
        <mesh position={[x, 3.8, 0.08]}>
          <planeGeometry args={[0.8, 0.74]} />
          <meshBasicMaterial color={side === 0 ? '#ffd08a' : '#5f6196'} />
        </mesh>
      </React.Fragment>
    ))}
    <Box args={[0.6, 0.34, 0.44]} color="#b5885a" position={[-1.75, 0.17, 0.5]} />
    <Box
      args={[0.5, 0.28, 0.4]}
      color="#a97c50"
      position={[-1.7, 0.48, 0.48]}
      rotation={[0, 0.25, 0]}
    />
  </>
);

/**
 * 사무실의 바깥 모습입니다.
 */
const OfficeShop = ({ index, isInstant, name }: ShopProps) => (
  <>
    <Box args={[4.4, 3.9, 3]} color="#c3d0db" position={[0, 1.95, -1.5]} />
    <Box args={[4.6, 0.18, 3.2]} color="#2f3b48" position={[0, 3.95, -1.5]} />
    <Box args={[2.5, 1.56, 0.1]} color="#2f3b48" position={[-0.75, 1.5, 0.03]} />
    <LitWindow
      delay={0.25 + index * 0.4}
      draw={drawOfficeWindow}
      isInstant={isInstant}
      position={[-0.75, 1.5, 0.09]}
      size={[2.34, 1.4]}
    />
    <Door color="#3f6fa3" x={1.4} />
    <Sign
      background="#f4f7fa"
      color="#2f3b48"
      position={[0, 2.95, 0.1]}
      size={[2.5, 0.46]}
      text={name}
    />
  </>
);

/**
 * 사진관의 바깥 모습입니다.
 */
const PhotoShop = ({ index, isInstant, name }: ShopProps) => (
  <>
    <Box args={[4.4, 3.6, 3]} color="#ede6d9" position={[0, 1.8, -1.5]} />
    <Box args={[4.46, 0.72, 3.06]} color="#747b4e" position={[0, 0.36, -1.5]} />
    <Box args={[4.6, 0.2, 3.2]} color="#5f6640" position={[0, 3.68, -1.5]} />
    <Box args={[4.46, 0.1, 0.1]} color="#b74335" position={[0, 3.3, 0.02]} />
    <Box args={[2.5, 1.56, 0.1]} color="#c08a55" position={[-0.75, 1.56, 0.03]} />
    <LitWindow
      delay={0.25 + index * 0.4}
      draw={drawPhotoWindow}
      isInstant={isInstant}
      position={[-0.75, 1.56, 0.09]}
      size={[2.34, 1.4]}
    />
    <Awning colors={['#747b4e', '#f3eee0']} position={[-0.75, 2.5, 0.1]} width={2.7} />
    <Door color="#c08a55" x={1.4} />
    <Sign
      background="#5f6640"
      color="#f6efdd"
      position={[0, 2.98, 0.14]}
      size={[2.6, 0.44]}
      text={name}
    />
  </>
);

const SHOPS: Record<GalleryHallId, React.ComponentType<ShopProps>> = {
  commission: CommercialShop,
  illustration: IllustrationShop,
  photo: PhotoShop,
  portfolio: OfficeShop,
};

/**
 * 관 하나의 가게입니다.
 */
export const LobbyShop = ({ hallId, ...props }: ShopProps & { hallId: GalleryHallId }) => {
  const Shop = SHOPS[hallId];

  return (
    <>
      <Shop {...props} />
      <ContactShadow opacity={0.4} position={[0, -0.4]} size={[6.4, 4.6]} />
    </>
  );
};

/**
 * 코드를 받는 매표소입니다.
 */
export const TicketBooth = ({ text }: { text: string }) => (
  <>
    <Box args={[1.7, 1.1, 1.3]} color="#d9573f" position={[0, 0.55, 0]} />
    <Box args={[1.9, 0.12, 1.5]} color="#f3eee0" position={[0, 1.14, 0.06]} />
    <Box args={[1.5, 1.1, 0.08]} color="#7b4b3b" position={[0, 1.72, -0.5]} />
    <mesh position={[0, 1.72, -0.44]}>
      <planeGeometry args={[1.5, 1.1]} />
      <meshBasicMaterial color="#ffdf9e" />
    </mesh>
    {[-0.78, 0.78].map(x => (
      <React.Fragment key={x}>
        <Box args={[0.12, 1.2, 0.12]} color="#f3eee0" position={[x, 1.75, 0.55]} />
        <Box args={[0.12, 1.2, 0.12]} color="#f3eee0" position={[x, 1.75, -0.5]} />
      </React.Fragment>
    ))}
    {Array.from({ length: 10 }, (_, slice) => (
      <mesh castShadow key={slice} position={[0, 2.86, 0]}>
        <coneGeometry
          args={[1.5, 0.95, 1, 1, true, (slice * Math.PI) / 5 - Math.PI / 10, Math.PI / 5]}
        />
        <meshLambertMaterial color={slice % 2 === 0 ? '#e9ad3c' : '#f8f1de'} flatShading side={2} />
      </mesh>
    ))}
    {Array.from({ length: 10 }, (_, slice) => (
      <mesh
        key={slice}
        position={[
          Math.sin((slice * Math.PI) / 5) * 1.43,
          2.36,
          Math.cos((slice * Math.PI) / 5) * 1.43,
        ]}
        rotation-y={(slice * Math.PI) / 5}
      >
        <circleGeometry args={[0.45, 20, Math.PI, Math.PI]} />
        <meshLambertMaterial color={slice % 2 === 0 ? '#e9ad3c' : '#f8f1de'} side={2} />
      </mesh>
    ))}
    <mesh position={[0, 3.4, 0]}>
      <sphereGeometry args={[0.12, 16, 12]} />
      <meshLambertMaterial color="#f3eee0" />
    </mesh>
    <Sign
      background="#f3eee0"
      color="#a53c2a"
      position={[0, 0.6, 0.68]}
      size={[1.2, 0.36]}
      text={text}
    />
    <mesh position={[0.42, 1.27, 0.3]} rotation-x={-1.2}>
      <planeGeometry args={[0.34, 0.18]} />
      <meshLambertMaterial color="#fff6dc" />
    </mesh>
    <mesh position={[-0.46, 1.27, 0.34]}>
      <sphereGeometry args={[0.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshLambertMaterial color="#d7a545" />
    </mesh>
    <pointLight color="#ffcf8a" decay={1.6} distance={6} intensity={8} position={[0, 1.9, 1.2]} />
    <ContactShadow opacity={0.42} position={[0, 0]} size={[3, 2.6]} />
  </>
);

/**
 * 불 켜진 가로등입니다.
 */
export const StreetLamp = ({ position: [x, z] }: { position: [number, number] }) => (
  <group position={[x, 0, z]}>
    <mesh castShadow position={[0, 1.4, 0]}>
      <cylinderGeometry args={[0.045, 0.07, 2.8, 14]} />
      <meshLambertMaterial color="#2b2a45" />
    </mesh>
    <mesh position={[0, 2.98, 0]}>
      <sphereGeometry args={[0.2, 20, 16]} />
      <meshBasicMaterial color="#fff0c4" />
    </mesh>
    <mesh position={[0, 3.22, 0]}>
      <coneGeometry args={[0.24, 0.16, 18]} />
      <meshLambertMaterial color="#2b2a45" />
    </mesh>
    <ContactShadow opacity={0.35} position={[0, 0]} size={[0.8, 0.8]} />
  </group>
);

/**
 * 둥근 잎이 겹친 나무입니다.
 */
export const Tree = ({
  position: [x, z],
  scale,
}: {
  position: [number, number];
  scale: number;
}) => (
  <group position={[x, 0, z]} scale={scale}>
    <mesh castShadow position={[0, 0.7, 0]}>
      <cylinderGeometry args={[0.13, 0.2, 1.4, 12]} />
      <meshLambertMaterial color="#6d5147" />
    </mesh>
    {(
      [
        [0, 2.1, 0, 0.95, '#4f7f74'],
        [-0.55, 1.75, 0.2, 0.62, '#47736b'],
        [0.58, 1.8, 0.1, 0.66, '#5b8c7d'],
      ] as const
    ).map(([leafX, leafY, leafZ, radius, color]) => (
      <mesh castShadow key={leafX} position={[leafX, leafY, leafZ]}>
        <sphereGeometry args={[radius, 20, 16]} />
        <meshLambertMaterial color={color} />
      </mesh>
    ))}
    <ContactShadow opacity={0.35} position={[0, 0]} size={[2.2, 2.2]} />
  </group>
);
