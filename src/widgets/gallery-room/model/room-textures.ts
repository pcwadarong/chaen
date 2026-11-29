'use client';

import { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void;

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
 * 코드로 그린 텍스처를 만들고, 쓰던 곳이 사라지면 GPU 메모리에서 내립니다.
 * 이미지 파일을 받지 않아 방이 바로 나타납니다.
 */
export const useCanvasTexture = (draw: Draw, width: number, height: number) => {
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

/**
 * 길이가 어긋나게 깔린 마루입니다.
 */
export const createPlanksDraw =
  (tones: readonly string[], gapColor: string): Draw =>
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
  (base: string, mark: string): Draw =>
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
 * 세로 널판을 이어 붙인 벽 아랫부분입니다.
 */
export const createWainscotDraw =
  (base: string, line: string): Draw =>
  (context, width, height) => {
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);
    context.fillStyle = line;
    context.globalAlpha = 0.5;
    context.fillRect(0, 0, 3, height);
    context.globalAlpha = 0.18;
    context.fillRect(3, 0, 6, height);
    context.globalAlpha = 1;
  };

/** 창밖의 낮 풍경입니다. 구름, 겹친 언덕, 작은 집이 있습니다. */
export const drawDayView: Draw = (context, width, height) => {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#86c5ea');
  sky.addColorStop(0.7, '#d8eff5');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#ffffff';
  for (const [x, y, size] of [
    [0.2, 0.2, 1],
    [0.72, 0.13, 0.75],
    [0.55, 0.36, 0.55],
  ]) {
    for (const [dx, dy, radius] of [
      [-34, 6, 24],
      [0, -6, 34],
      [38, 6, 26],
      [10, 12, 28],
    ]) {
      context.beginPath();
      context.arc(x * width + dx * size, y * height + dy * size, radius * size, 0, Math.PI * 2);
      context.fill();
    }
  }

  for (const [color, top, wave] of [
    ['#9dcf9a', 0.6, 26],
    ['#74b27c', 0.7, 34],
    ['#4f9468', 0.82, 22],
  ] as const) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) {
      context.lineTo(x, top * height + Math.sin(x / 70 + top * 20) * wave);
    }
    context.lineTo(width, height);
    context.fill();
  }

  context.fillStyle = '#fff4dc';
  context.fillRect(width * 0.62, height * 0.66, 46, 36);
  context.fillStyle = '#d9573f';
  context.beginPath();
  context.moveTo(width * 0.62 - 8, height * 0.66);
  context.lineTo(width * 0.62 + 23, height * 0.66 - 30);
  context.lineTo(width * 0.62 + 54, height * 0.66);
  context.fill();
};

/** 창밖의 밤 도시입니다. 달과 군데군데 불 켜진 창이 있습니다. */
export const drawNightView: Draw = (context, width, height) => {
  const random = createRandom(44);
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#161b3d');
  sky.addColorStop(1, '#4a4a86');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#fff3cf';
  context.beginPath();
  context.arc(width * 0.76, height * 0.2, 34, 0, Math.PI * 2);
  context.fill();

  for (let star = 0; star < 50; star += 1) {
    context.globalAlpha = 0.3 + random() * 0.5;
    context.fillRect(random() * width, random() * height * 0.5, 2, 2);
  }
  context.globalAlpha = 1;

  for (const [color, base, light] of [
    ['#343766', 0.42, 0.16],
    ['#23264d', 0.56, 0.3],
  ] as const) {
    let x = -10;
    while (x < width) {
      const buildingWidth = 46 + random() * 60;
      const top = (base + random() * 0.2) * height;
      context.fillStyle = color;
      context.fillRect(x, top, buildingWidth, height - top);

      for (let wy = top + 12; wy < height - 10; wy += 20) {
        for (let wx = x + 9; wx < x + buildingWidth - 12; wx += 17) {
          if (random() > light) continue;
          context.fillStyle = random() > 0.25 ? '#ffd98c' : '#a9c8ff';
          context.fillRect(wx, wy, 8, 10);
        }
      }
      x += buildingWidth + random() * 8;
    }
  }
};

/** 파란 밑그림 위에 빨간 교정을 넣은 콘티 한 장입니다. */
export const createStoryboardDraw =
  (seed: number): Draw =>
  (context, width, height) => {
    const random = createRandom(seed);
    context.fillStyle = '#f8f6f0';
    context.fillRect(0, 0, width, height);
    context.lineWidth = 3;
    context.strokeStyle = '#33343f';

    let y = 12;
    while (y < height - 40) {
      const rowHeight = Math.min(50 + random() * 46, height - 12 - y);
      const split = random() > 0.35 ? 0.35 + random() * 0.3 : 1;
      const cells =
        split < 1
          ? [
              [12, (width - 30) * split],
              [18 + (width - 30) * split, (width - 30) * (1 - split)],
            ]
          : [[12, width - 24]];

      for (const [x, cellWidth] of cells) {
        context.strokeRect(x, y, cellWidth, rowHeight);
        context.save();
        context.beginPath();
        context.rect(x, y, cellWidth, rowHeight);
        context.clip();
        context.strokeStyle = '#7fa9dc';
        context.lineWidth = 2;
        const centerX = x + cellWidth * (0.3 + random() * 0.4);
        context.beginPath();
        context.arc(centerX, y + rowHeight * 0.42, rowHeight * 0.2, 0, Math.PI * 2);
        context.moveTo(centerX - rowHeight * 0.36, y + rowHeight);
        context.quadraticCurveTo(
          centerX,
          y + rowHeight * 0.4,
          centerX + rowHeight * 0.36,
          y + rowHeight,
        );
        context.stroke();
        context.restore();
      }
      y += rowHeight + 6;
    }

    context.strokeStyle = '#e8493f';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(
      width * (0.3 + random() * 0.4),
      height * (0.3 + random() * 0.4),
      28,
      18,
      0.3,
      0,
      Math.PI * 2,
    );
    context.stroke();
  };

/** 마감일에 빨간 동그라미를 친 달력입니다. */
export const drawDeadlineCalendar: Draw = (context, width, height) => {
  context.fillStyle = '#f8f6f0';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#e8493f';
  context.fillRect(0, 0, width, height * 0.17);
  context.strokeStyle = '#c9c6bd';
  context.lineWidth = 1.5;
  const cellWidth = width / 7;
  const cellHeight = (height * 0.8) / 5;

  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      const x = column * cellWidth;
      const y = height * 0.2 + row * cellHeight;
      context.strokeRect(x, y, cellWidth, cellHeight);
      if (row * 7 + column < 19) {
        context.beginPath();
        context.moveTo(x + 6, y + 6);
        context.lineTo(x + cellWidth - 6, y + cellHeight - 6);
        context.stroke();
      }
    }
  }

  context.strokeStyle = '#e8493f';
  context.lineWidth = 5;
  context.beginPath();
  context.arc(cellWidth * 5.5, height * 0.2 + cellHeight * 2.5, cellHeight * 0.42, 0, Math.PI * 2);
  context.stroke();
};

/** 펼친 그림책의 두 쪽입니다. */
export const drawOpenBook: Draw = (context, width, height) => {
  context.fillStyle = '#fffaf0';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#a8d8e8';
  context.fillRect(16, 16, width / 2 - 26, height - 32);
  context.fillStyle = '#f2c14e';
  context.beginPath();
  context.arc(width * 0.17, height * 0.36, 24, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#5c9f6b';
  context.beginPath();
  context.ellipse(width * 0.27, height * 0.96, width * 0.22, height * 0.34, 0, Math.PI, 0);
  context.fill();
  context.fillStyle = '#8d8a80';
  for (let line = 0; line < 7; line += 1) {
    context.fillRect(width * 0.57, 34 + line * 22, width * (line === 6 ? 0.18 : 0.35), 4);
  }
};

/** 작업 화면입니다. 파란 밑그림과 도구 막대가 있습니다. */
export const drawTabletScreen: Draw = (context, width, height) => {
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

/**
 * 가운데가 밝고 가장자리로 갈수록 부드럽게 사라지는 원을 그립니다.
 */
const createFalloffDraw =
  (centerY: number): Draw =>
  (context, width, height) => {
    context.fillStyle = '#000000';
    context.fillRect(0, 0, width, height);
    const gradient = context.createRadialGradient(
      width / 2,
      height * centerY,
      0,
      width / 2,
      height / 2,
      width / 2,
    );

    for (let step = 0; step <= 10; step += 1) {
      const ratio = step / 10;
      const level = Math.round(255 * (1 - ratio) ** 2 * (1 + 2 * ratio));
      gradient.addColorStop(ratio, `rgb(${level}, ${level}, ${level})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  };

/** 바닥에 드리운 물건 그림자와 둥글게 번지는 빛입니다. */
export const drawContactShadow = createFalloffDraw(0.5);

/** 액자 위에서 아래로 퍼지는 조명입니다. */
export const drawPictureLight = createFalloffDraw(0.38);

/** 벽에 걸린 액자의 번진 그림자입니다. */
export const drawFrameShadow: Draw = (context, width, height) => {
  context.fillStyle = '#000000';
  context.fillRect(0, 0, width, height);
  context.filter = `blur(${width * 0.05}px)`;
  context.fillStyle = '#ffffff';
  context.fillRect(width * 0.17, height * 0.17, width * 0.66, height * 0.66);
};

/** 창살 모양으로 바닥에 떨어진 햇빛입니다. */
export const drawSunPatch: Draw = (context, width, height) => {
  context.fillStyle = '#000000';
  context.fillRect(0, 0, width, height);
  context.filter = `blur(${width * 0.014}px)`;
  context.fillStyle = '#ffffff';
  for (let column = 0; column < 2; column += 1) {
    for (let row = 0; row < 3; row += 1) {
      context.fillRect(
        width * (0.1 + column * 0.42),
        height * (0.08 + row * 0.29),
        width * 0.37,
        height * 0.25,
      );
    }
  }
};

/** 아래로 갈수록 짙어지는 음영입니다. */
export const drawEdgeShade: Draw = (context, width, height) => {
  const gradient = context.createLinearGradient(0, 0, 0, height);

  for (let step = 0; step <= 8; step += 1) {
    const ratio = step / 8;
    const level = Math.round(255 * ratio ** 2.2);
    gradient.addColorStop(ratio, `rgb(${level}, ${level}, ${level})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
};
