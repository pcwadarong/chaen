'use client';

import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

import {
  type CommercialSlot,
  type CommercialWork,
  fitArtwork,
} from '@/widgets/gallery-room/model/commercial-room-layout';
import type { CommercialRoom } from '@/widgets/gallery-room/model/create-commercial-room';

/** 멀리서 볼 때의 긴 변입니다. 24점을 모두 올려도 휴대폰이 감당할 수 있는 크기입니다. */
const WALL_EDGE = 512;
const FOCUSED_EDGE = 1280;
const CONCURRENT_LOADS = 4;
/** 큰 그림을 그려 GPU에 올리는 동안 화면이 멈칫해, 카메라가 거의 도착한 뒤에 합니다. */
const SHARPEN_DELAY_MS = 700;
const MAT_COLOR = '#f4f1ec';
const MAT_EDGE_COLOR = '#d9d4cb';

/**
 * 액자 비율의 종이에 작품을 자르지 않고 올린 텍스처를 만듭니다.
 */
const createArtworkTexture = async (
  blob: Blob,
  slot: CommercialSlot,
  aspect: number,
  edge: number,
) => {
  const image = await createImageBitmap(blob);
  const pixelsPerMeter = edge / Math.max(slot.height, slot.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(slot.width * pixelsPerMeter);
  canvas.height = Math.round(slot.height * pixelsPerMeter);

  const context = canvas.getContext('2d');
  const size = fitArtwork(slot, aspect);
  const width = size.width * pixelsPerMeter;
  const height = size.height * pixelsPerMeter;
  const left = (canvas.width - width) / 2;
  const top = (canvas.height - height) / 2;
  const border = edge / 320;

  if (context) {
    context.imageSmoothingQuality = 'high';
    context.fillStyle = MAT_COLOR;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = MAT_EDGE_COLOR;
    context.fillRect(left - border, top - border, width + border * 2, height + border * 2);
    context.drawImage(image, left, top, width, height);
  }
  image.close();

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;

  return texture;
};

type UseCommercialArtworksParams = {
  focusedIndex: number;
  /** 걸 그림을 모두 걸었을 때 부릅니다. */
  onHung: () => void;
  room: CommercialRoom;
  works: CommercialWork[];
};

/**
 * 작품을 작게 줄여 앞자리부터 걸고, 가까이 보는 작품만 선명한 것으로 바꿉니다.
 * 받은 파일은 압축된 채로 들고 있어, 다시 선명하게 볼 때 서버에 또 요청하지 않습니다.
 */
export const useCommercialArtworks = ({
  focusedIndex,
  onHung,
  room,
  works,
}: UseCommercialArtworksParams) => {
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  const onHungRef = useRef(onHung);
  const loadsRef = useRef<Promise<Blob | null>[]>([]);
  const wallTexturesRef = useRef(new Map<number, CanvasTexture>());

  useEffect(() => {
    onHungRef.current = onHung;
  }, [onHung]);

  useEffect(() => {
    const controller = new AbortController();
    const wallTextures = new Map<number, CanvasTexture>();
    const { signal } = controller;
    const resolvers: ((blob: Blob | null) => void)[] = [];
    let nextIndex = 0;

    wallTexturesRef.current = wallTextures;
    loadsRef.current = works.map(
      (_, index) =>
        new Promise(resolve => {
          resolvers[index] = resolve;
        }),
    );

    /** 작품 하나를 받아 겁니다. 받지 못한 자리는 흰 액자로 남깁니다. */
    const hang = async (index: number) => {
      const { item, slot } = works[index];

      try {
        const response = await fetch(item.wallSrc, { signal });
        if (!response.ok) throw new Error(`작품을 받지 못했습니다: ${response.status}`);

        const blob = await response.blob();
        const texture = await createArtworkTexture(blob, slot, item.aspect, WALL_EDGE);
        if (signal.aborted) return texture.dispose();

        wallTextures.set(index, texture);
        gl.initTexture(texture);
        room.setArtwork(slot.id, texture);
        resolvers[index](blob);
        invalidate();
      } catch {
        resolvers[index](null);
      }
    };

    /** 순서를 기다리던 작품을 하나씩 가져갑니다. */
    const work = async () => {
      while (nextIndex < works.length && !signal.aborted) {
        const index = nextIndex;
        nextIndex += 1;
        await hang(index);
      }
    };

    void Promise.all(Array.from({ length: CONCURRENT_LOADS }, work)).then(() => {
      if (signal.aborted) return;

      onHungRef.current();
      invalidate();
    });

    return () => {
      controller.abort();
      resolvers.forEach(resolve => resolve(null));
      works.forEach(({ slot }) => room.setArtwork(slot.id, null));
      wallTextures.forEach(texture => texture.dispose());
      // 아래 효과의 정리가 이어서 실행되며 여기서 지운 그림을 다시 걸지 않게 합니다.
      wallTextures.clear();
    };
  }, [gl, invalidate, room, works]);

  useEffect(() => {
    const focusedWork = works[focusedIndex];
    if (!focusedWork) return;

    const { item, slot } = focusedWork;
    let isActive = true;
    let sharpTexture: CanvasTexture | null = null;

    /** 받아 둔 파일로 선명한 그림을 만들어 바꿔 겁니다. */
    const sharpen = async () => {
      const blob = await loadsRef.current[focusedIndex];
      if (!blob || !isActive) return;

      const texture = await createArtworkTexture(blob, slot, item.aspect, FOCUSED_EDGE);
      if (!isActive) return texture.dispose();

      sharpTexture = texture;
      room.setArtwork(slot.id, texture);
      invalidate();
    };

    // 선명한 그림을 못 만들어도 벽에 걸린 작은 그림이 남습니다.
    const timer = window.setTimeout(() => sharpen().catch(() => undefined), SHARPEN_DELAY_MS);

    return () => {
      isActive = false;
      window.clearTimeout(timer);
      if (!sharpTexture) return;

      room.setArtwork(slot.id, wallTexturesRef.current.get(focusedIndex) ?? null);
      sharpTexture.dispose();
      invalidate();
    };
  }, [focusedIndex, invalidate, room, works]);
};
