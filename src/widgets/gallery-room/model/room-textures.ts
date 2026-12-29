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

/**
 * 두 태블릿의 화면은 50×31cm입니다. UV의 왼쪽 위가 (0, 0)이고 아래쪽으로 v가 커집니다.
 * 화면 전체가 그리기 영역이므로 색상 견본도 밑그림과 함께 지울 수 있습니다.
 */
export const TABLET_SIZE = { width: 400, height: 248 } as const;

/** 대기 중인 태블릿에 종이와 고양이 밑그림을 그립니다. 두 화면이 한 텍스처를 공유합니다. */
export const drawTabletScreen: DrawTexture = (context, width, height) => {
  context.fillStyle = '#fff5df';
  context.fillRect(0, 0, width, height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 6;
  context.strokeStyle = '#526480';

  // 귀와 볼, 코끝에 색을 얹고 한 줄로 얼굴의 외곽을 잇습니다.
  context.fillStyle = '#e6a46b';
  context.fill(new Path2D('M109 118 L114 48 Q119 35 170 82 Q155 121 109 118 Z'));
  context.fill(new Path2D('M253 86 Q292 41 301 51 L308 122 Q271 123 253 86 Z'));
  context.stroke(
    new Path2D(
      'M110 116 Q108 57 115 47 Q123 37 168 81 Q207 71 253 84 Q291 39 300 50 Q307 61 307 120 C365 232 48 232 110 116 Z',
    ),
  );
  context.stroke(
    new Path2D(
      'M154 137 Q164 149 175 136 M239 136 Q249 149 260 137 M190 158 Q200 169 207 155 Q215 169 225 158',
    ),
  );
  context.stroke(
    new Path2D('M122 150 L78 144 M125 166 L85 177 M293 151 L338 143 M291 166 L334 176'),
  );
  context.fillStyle = '#526480';
  context.fill(new Path2D('M199 146 L216 146 L207 157 Z'));
  ['#526480', '#e6a46b', '#da796d', '#86a493'].forEach((color, index) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(26, 29 + index * 32, 11, 0, Math.PI * 2);
    context.fill();
  });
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
