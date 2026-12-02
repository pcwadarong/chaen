'use client';

import { createFalloffDraw } from '@/entities/gallery/lib/scene-textures';
import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';

/**
 * 그릴 때마다 같은 결과가 나오는 난수입니다.
 */
const createRandom = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

/**
 * 길이가 어긋나게 깔린 마루입니다.
 */
export const createPlanksDraw =
  (tones: readonly string[], gapColor: string): DrawTexture =>
  (context, width, height) => {
    const random = createRandom(7);
    const rows = 8;
    const rowHeight = height / rows;

    for (let row = 0; row < rows; row += 1) {
      const offset = random() * width;
      for (let plank = 0; plank < 3; plank += 1) {
        const x = (offset + (plank * width) / 2) % (width * 1.5);
        for (const shift of [0, -width * 1.5]) {
          context.fillStyle = tones[Math.floor(random() * tones.length)];
          context.fillRect(x + shift, row * rowHeight, width / 2, rowHeight);
          context.fillStyle = gapColor;
          context.fillRect(x + shift, row * rowHeight, 2, rowHeight);
        }
      }
      context.globalAlpha = 0.1;
      context.fillStyle = gapColor;
      for (let grain = 0; grain < 7; grain += 1) {
        context.fillRect(
          random() * width,
          row * rowHeight + random() * rowHeight,
          60 + random() * 200,
          1.4,
        );
      }
      context.globalAlpha = 1;
      context.fillStyle = gapColor;
      context.fillRect(0, row * rowHeight, width, 2);
    }
  };

/**
 * 손으로 칠한 벽의 옅은 얼룩입니다.
 */
export const createPlasterDraw =
  (base: string, mark: string): DrawTexture =>
  (context, width, height) => {
    const random = createRandom(21);
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);
    context.fillStyle = mark;

    for (let index = 0; index < 260; index += 1) {
      context.globalAlpha = 0.02 + random() * 0.035;
      context.beginPath();
      context.ellipse(
        random() * width,
        random() * height,
        20 + random() * 60,
        6 + random() * 18,
        random() * Math.PI,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.globalAlpha = 1;
  };

/** 작업 화면입니다. 파란 밑그림과 도구 막대가 있습니다. */
export const drawTabletScreen: DrawTexture = (context, width, height) => {
  context.fillStyle = '#30323f';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#fbfaf6';
  context.fillRect(width * 0.3, 14, width * 0.42, height - 28);
  context.strokeStyle = '#6f9fdc';
  context.lineWidth = 3;
  context.beginPath();
  context.arc(width * 0.51, height * 0.36, height * 0.14, 0, Math.PI * 2);
  context.moveTo(width * 0.38, height * 0.9);
  context.quadraticCurveTo(width * 0.51, height * 0.34, width * 0.64, height * 0.9);
  context.stroke();
  for (let tool = 0; tool < 6; tool += 1) {
    context.fillStyle = tool === 2 ? '#e8493f' : '#5c5f70';
    context.fillRect(16, 18 + tool * 30, 20, 20);
  }
};

/*
 * 아래는 투명도로 쓰는 텍스처입니다. alphaMap은 밝기를 읽으므로 투명이 아니라 검은 바탕에 그립니다.
 */

/** 액자 위에서 아래로 퍼지는 조명입니다. */
export const drawPictureLight = createFalloffDraw(0.38);

/** 벽에 걸린 액자의 번진 그림자입니다. */
export const drawFrameShadow: DrawTexture = (context, width, height) => {
  context.fillStyle = '#000000';
  context.fillRect(0, 0, width, height);
  context.filter = `blur(${width * 0.05}px)`;
  context.fillStyle = '#ffffff';
  context.fillRect(width * 0.17, height * 0.17, width * 0.66, height * 0.66);
};

/** 아래로 갈수록 짙어지는 음영입니다. */
export const drawEdgeShade: DrawTexture = (context, width, height) => {
  const gradient = context.createLinearGradient(0, 0, 0, height);

  for (let step = 0; step <= 8; step += 1) {
    const ratio = step / 8;
    const level = Math.round(255 * ratio ** 2.2);
    gradient.addColorStop(ratio, `rgb(${level}, ${level}, ${level})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
};
