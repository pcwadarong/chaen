'use client';

import { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** 캔버스에 텍스처를 그리는 함수입니다. 같은 함수를 넘겨야 텍스처를 다시 만들지 않습니다. */
export type DrawTexture = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

/**
 * 코드로 그린 텍스처를 만들고, 쓰던 곳이 사라지면 GPU 메모리에서 내립니다.
 * 이미지 파일을 받지 않아 방이 바로 나타납니다.
 */
export const useCanvasTexture = (draw: DrawTexture, width: number, height: number) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (context) draw(context, width, height);

    const canvasTexture = new CanvasTexture(canvas);
    canvasTexture.colorSpace = SRGBColorSpace;
    canvasTexture.anisotropy = 8;
    canvasTexture.wrapS = RepeatWrapping;
    canvasTexture.wrapT = RepeatWrapping;

    return canvasTexture;
  }, [draw, height, width]);

  useEffect(() => () => texture.dispose(), [texture]);

  return texture;
};
