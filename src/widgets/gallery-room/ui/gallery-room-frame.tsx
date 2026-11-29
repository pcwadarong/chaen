'use client';

import { type ThreeEvent, useThree } from '@react-three/fiber';
import React, { useState } from 'react';
import { AdditiveBlending, type Texture } from 'three';

import type { GalleryFrame } from '@/widgets/gallery-room/model/gallery-room-layout';
import type { GalleryRoomTheme } from '@/widgets/gallery-room/model/gallery-room-theme';
import { useWallTexture } from '@/widgets/gallery-room/model/use-wall-texture';

const FRAME_BORDER = 0.12;
const CLICK_MAX_DRAG = 6;

type GalleryRoomFrameProps = {
  frame: GalleryFrame;
  glowTexture: Texture;
  isNearby: boolean;
  onSelect?: () => void;
  theme: GalleryRoomTheme;
};

/**
 * 벽에 걸린 액자 하나입니다. 그림은 조명과 톤매핑의 영향을 받지 않아 원본 색 그대로 보입니다.
 */
export const GalleryRoomFrame = ({
  frame,
  glowTexture,
  isNearby,
  onSelect,
  theme,
}: GalleryRoomFrameProps) => {
  const domElement = useThree(state => state.gl.domElement);
  const [isHovered, setIsHovered] = useState(false);
  const texture = useWallTexture(frame.item?.wallSrc, isNearby);

  /**
   * 커서와 액자 강조를 함께 바꿉니다.
   */
  const handleHover = (nextIsHovered: boolean) => {
    if (!onSelect) return;

    setIsHovered(nextIsHovered);
    domElement.style.cursor = nextIsHovered ? 'pointer' : '';
  };

  /**
   * 둘러보려고 끈 동작을 클릭으로 처리하지 않습니다.
   */
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > CLICK_MAX_DRAG) return;

    event.stopPropagation();
    onSelect?.();
  };

  return (
    <group
      onClick={handleClick}
      onPointerOut={() => handleHover(false)}
      onPointerOver={() => handleHover(true)}
      position={frame.position}
      rotation-y={frame.rotationY}
    >
      <mesh position={[0, 0.15, 0.01]} raycast={() => null}>
        <planeGeometry args={[frame.width + 2.4, frame.height + 2.4]} />
        <meshBasicMaterial
          blending={AdditiveBlending}
          depthWrite={false}
          map={glowTexture}
          opacity={isHovered ? 0.24 : 0.12}
          transparent
        />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry
          args={[frame.width + FRAME_BORDER * 2, frame.height + FRAME_BORDER * 2, 0.1]}
        />
        <meshStandardMaterial
          color={isHovered ? theme.accent : theme.frame}
          metalness={0.25}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0, 0.105]}>
        <planeGeometry args={[frame.width, frame.height]} />
        <meshBasicMaterial
          color={texture ? '#ffffff' : '#e6dfd2'}
          key={texture?.uuid ?? 'empty'}
          map={texture}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -frame.height / 2 - 0.36, 0.03]}>
        <boxGeometry args={[0.46, 0.14, 0.03]} />
        <meshStandardMaterial color="#efe2bd" metalness={0.3} roughness={0.45} />
      </mesh>
    </group>
  );
};
