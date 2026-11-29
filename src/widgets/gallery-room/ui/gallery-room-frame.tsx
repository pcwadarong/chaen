'use client';

import { type ThreeEvent, useThree } from '@react-three/fiber';
import React, { useState } from 'react';
import type { Texture } from 'three';

import type { GalleryFrame } from '@/widgets/gallery-room/model/gallery-room-layout';
import type { GalleryRoomTheme } from '@/widgets/gallery-room/model/gallery-room-theme';
import { useWallTexture } from '@/widgets/gallery-room/model/use-wall-texture';
import { LightPatch } from '@/widgets/gallery-room/ui/interior/interior-parts';

const CLICK_MAX_DRAG = 6;
const MAT_WIDTH = 0.16;
const FRAME_DEPTH = 0.09;
/** 빛줄기 같은 반투명 효과보다 나중에 그려, 그림에 다른 색이 섞이지 않게 합니다. */
const PICTURE_RENDER_ORDER = 5;

type GalleryRoomFrameProps = {
  frame: GalleryFrame;
  frameColor: string;
  isNearby: boolean;
  lightTexture: Texture;
  onSelect?: () => void;
  shadowTexture: Texture;
  theme: GalleryRoomTheme;
};

/**
 * 벽에 걸린 액자 하나입니다. 바깥에서부터 틀, 흰 대지, 그림 순서로 안으로 들어갑니다.
 * 그림은 조명과 톤매핑의 영향을 받지 않아 원본 색 그대로 보입니다.
 */
export const GalleryRoomFrame = ({
  frame,
  frameColor,
  isNearby,
  lightTexture,
  onSelect,
  shadowTexture,
  theme,
}: GalleryRoomFrameProps) => {
  const domElement = useThree(state => state.gl.domElement);
  const [isHovered, setIsHovered] = useState(false);
  const texture = useWallTexture(frame.item?.wallSrc, isNearby);
  const matWidth = frame.width + MAT_WIDTH * 2;
  const matHeight = frame.height + MAT_WIDTH * 2;
  const { frameWidth } = theme;
  const outerWidth = matWidth + frameWidth * 2;
  const outerHeight = matHeight + frameWidth * 2;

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

  // 멀리 있는 액자는 몇 픽셀로만 보여, 그림자와 조명 없이 틀과 대지만 그립니다.
  if (!isNearby) {
    return (
      <group onClick={handleClick} position={frame.position} rotation-y={frame.rotationY}>
        <mesh position={[0, 0, FRAME_DEPTH / 2]}>
          <boxGeometry args={[outerWidth, outerHeight, FRAME_DEPTH]} />
          <meshLambertMaterial color={frameColor} />
        </mesh>
        <mesh position={[0, 0, FRAME_DEPTH + 0.01]}>
          <planeGeometry args={[matWidth, matHeight]} />
          <meshBasicMaterial color={theme.mat} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={frame.position} rotation-y={frame.rotationY}>
      <LightPatch
        color={theme.frameLight.color}
        opacity={theme.frameLight.opacity * (isHovered ? 1.5 : 1)}
        position={[0, 0.2, 0.025]}
        size={[outerWidth + 1.7, outerHeight + 1.9]}
        texture={lightTexture}
      />
      <mesh position={[0.05, -0.1, 0.03]} raycast={() => null}>
        <planeGeometry args={[outerWidth * 1.44, outerHeight * 1.44]} />
        <meshBasicMaterial
          alphaMap={shadowTexture}
          color="#000000"
          depthWrite={false}
          opacity={theme.shadowOpacity}
          transparent
        />
      </mesh>
      <group
        onClick={handleClick}
        onPointerOut={() => handleHover(false)}
        onPointerOver={() => handleHover(true)}
        position={[0, 0, isHovered ? 0.06 : 0.035]}
      >
        {[-1, 1].map(side => (
          <React.Fragment key={side}>
            <mesh position={[(side * (matWidth + frameWidth)) / 2, 0, FRAME_DEPTH / 2]}>
              <boxGeometry args={[frameWidth, outerHeight, FRAME_DEPTH]} />
              <meshLambertMaterial color={frameColor} />
            </mesh>
            <mesh position={[0, (side * (matHeight + frameWidth)) / 2, FRAME_DEPTH / 2]}>
              <boxGeometry args={[matWidth, frameWidth, FRAME_DEPTH]} />
              <meshLambertMaterial color={frameColor} />
            </mesh>
          </React.Fragment>
        ))}
        <mesh position={[0, 0, 0.02]} renderOrder={PICTURE_RENDER_ORDER + 0.02}>
          <planeGeometry args={[matWidth, matHeight]} />
          <meshBasicMaterial color={theme.mat} toneMapped={false} transparent />
        </mesh>
        <mesh position={[0, 0, 0.022]} renderOrder={PICTURE_RENDER_ORDER + 0.022}>
          <planeGeometry args={[frame.width + 0.025, frame.height + 0.025]} />
          <meshBasicMaterial color="#cfc8b8" toneMapped={false} transparent />
        </mesh>
        <mesh position={[0, 0, 0.026]} renderOrder={PICTURE_RENDER_ORDER + 0.026}>
          <planeGeometry args={[frame.width, frame.height]} />
          <meshBasicMaterial
            color={texture ? '#ffffff' : '#e4dfd3'}
            key={texture?.uuid ?? 'empty'}
            map={texture}
            toneMapped={false}
            transparent
          />
        </mesh>
      </group>
      {theme.hasPictureLamp ? (
        <group position={[0, outerHeight / 2 + 0.16, 0]}>
          <mesh position={[0, 0.02, 0.14]} rotation-x={0.4}>
            <boxGeometry args={[0.03, 0.03, 0.3]} />
            <meshLambertMaterial color="#c79a4b" />
          </mesh>
          <mesh position={[0, -0.03, 0.3]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.04, 0.04, Math.min(0.7, outerWidth * 0.4), 18]} />
            <meshLambertMaterial color="#c79a4b" />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};
