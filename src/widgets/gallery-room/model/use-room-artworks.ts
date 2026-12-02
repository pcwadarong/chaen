'use client';

import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

import type { BakedRoom } from '@/widgets/gallery-room/model/create-baked-room';
import {
  resolveFrame,
  type RoomFrame,
  type RoomWork,
} from '@/widgets/gallery-room/model/room-layout';

/** 멀리서 볼 때의 긴 변입니다. 모두 걸어도 휴대폰이 감당할 수 있는 크기입니다. */
const WALL_EDGE = 512;
const FOCUSED_EDGE = 1280;
const CONCURRENT_LOADS = 8;
/** 큰 그림을 그려 GPU에 올리는 동안 화면이 멈칫해, 카메라가 거의 도착한 뒤에 합니다. */
const SHARPEN_DELAY_MS = 700;
const MAT_COLOR = '#f4f1ec';
const MAT_EDGE_COLOR = '#d9d4cb';

/**
 * 이미지 파일을 받습니다.
 */
const fetchImage = async (src: string, signal: AbortSignal) => {
  const response = await fetch(src, { signal });
  if (!response.ok) throw new Error(`작품을 받지 못했습니다: ${response.status}`);

  return response.blob();
};

/**
 * 액자 안의 종이에 작품을 올린 텍스처를 만듭니다. 작품의 비율대로 만든 액자라면 자르지 않습니다.
 */
const createArtworkTexture = async (blob: Blob, { art, opening }: RoomFrame, edge: number) => {
  const image = await createImageBitmap(blob);
  const pixelsPerMeter = edge / Math.max(opening.height, opening.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(opening.width * pixelsPerMeter);
  canvas.height = Math.round(opening.height * pixelsPerMeter);

  const context = canvas.getContext('2d');
  const width = art.width * pixelsPerMeter;
  const height = art.height * pixelsPerMeter;
  const left = (canvas.width - width) / 2;
  const top = (canvas.height - height) / 2;
  const border = edge / 320;

  if (context) {
    context.imageSmoothingQuality = 'high';
    context.fillStyle = MAT_COLOR;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = MAT_EDGE_COLOR;
    context.fillRect(left - border, top - border, width + border * 2, height + border * 2);
    // 칸의 비율이 정해진 자리는 작품의 가운데를 칸의 비율로 잘라 채웁니다. 보통 자리는 비율이 같아 자르지 않습니다.
    const scale = Math.min(image.width / width, image.height / height);
    const cropWidth = width * scale;
    const cropHeight = height * scale;
    context.drawImage(
      image,
      (image.width - cropWidth) / 2,
      (image.height - cropHeight) / 2,
      cropWidth,
      cropHeight,
      left,
      top,
      width,
      height,
    );
  }
  image.close();

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;

  return texture;
};

type UseRoomArtworksParams = {
  focusedIndex: number;
  /** 걸 그림을 모두 걸었을 때 부릅니다. */
  onHung: () => void;
  room: BakedRoom;
  works: RoomWork[];
};

/**
 * 작은 이미지를 앞자리부터 걸고, 가까이 보는 작품만 선명한 것을 받아 바꿉니다.
 * 선명한 파일은 압축된 채로 들고 있어, 다시 볼 때 서버에 또 요청하지 않습니다.
 */
export const useRoomArtworks = ({ focusedIndex, onHung, room, works }: UseRoomArtworksParams) => {
  const gl = useThree(state => state.gl);
  const invalidate = useThree(state => state.invalidate);
  const onHungRef = useRef(onHung);
  const sharpBlobsRef = useRef(new Map<string, Blob>());
  const sharpSlotIdRef = useRef<string | null>(null);
  const wallTexturesRef = useRef(new Map<number, CanvasTexture>());

  useEffect(() => {
    onHungRef.current = onHung;
  }, [onHung]);

  useEffect(() => {
    const controller = new AbortController();
    const wallTextures = new Map<number, CanvasTexture>();
    const { signal } = controller;
    let nextIndex = 0;

    wallTexturesRef.current = wallTextures;

    /** 작품 하나를 받아 겁니다. 받지 못한 자리는 흰 액자로 남깁니다. */
    const hang = async (index: number) => {
      const { item, slot } = works[index];

      try {
        const blob = await fetchImage(item.thumbSrc, signal);
        const texture = await createArtworkTexture(
          blob,
          resolveFrame(slot, item.aspect),
          WALL_EDGE,
        );
        if (signal.aborted) return texture.dispose();

        wallTextures.set(index, texture);
        gl.initTexture(texture);
        // 먼저 도착한 선명한 그림을 작은 그림으로 덮지 않습니다.
        if (sharpSlotIdRef.current !== slot.id) room.setArtwork(slot.id, texture);
        invalidate();
      } catch {
        // 받지 못한 자리는 흰 액자입니다.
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
    const controller = new AbortController();
    let sharpTexture: CanvasTexture | null = null;

    /** 다가가는 동안 선명한 파일을 받아 두고, 거의 도착하면 그려서 바꿔 겁니다. */
    const sharpen = async () => {
      const arrival = new Promise(resolve => {
        window.setTimeout(resolve, SHARPEN_DELAY_MS);
      });
      const blob =
        sharpBlobsRef.current.get(item.id) ?? (await fetchImage(item.wallSrc, controller.signal));
      sharpBlobsRef.current.set(item.id, blob);

      await arrival;
      if (controller.signal.aborted) return;

      const texture = await createArtworkTexture(
        blob,
        resolveFrame(slot, item.aspect),
        FOCUSED_EDGE,
      );
      if (controller.signal.aborted) return texture.dispose();

      sharpTexture = texture;
      sharpSlotIdRef.current = slot.id;
      room.setArtwork(slot.id, texture);
      invalidate();
    };

    // 선명한 그림을 못 만들어도 벽에 걸린 작은 그림이 남습니다.
    sharpen().catch(() => undefined);

    return () => {
      controller.abort();
      if (!sharpTexture) return;

      sharpSlotIdRef.current = null;
      room.setArtwork(slot.id, wallTexturesRef.current.get(focusedIndex) ?? null);
      sharpTexture.dispose();
      invalidate();
    };
  }, [focusedIndex, invalidate, room, works]);
};
