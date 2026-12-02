import type { DrawTexture } from '@/shared/lib/three/use-canvas-texture';

/** 해 질 녘 하늘과 겹친 언덕, 멀리 켜진 집들의 불빛입니다. */
export const drawDuskSky: DrawTexture = (context, width, height) => {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#28336b');
  sky.addColorStop(0.36, '#5d5c9e');
  sky.addColorStop(0.56, '#c98aa6');
  sky.addColorStop(0.68, '#f6b98f');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  for (let star = 0; star < 70; star += 1) {
    const x = (star * 197.3) % width;
    const y = (star * 53.9) % (height * 0.34);
    context.globalAlpha = 0.25 + ((star * 37) % 10) / 18;
    context.fillStyle = '#fff6dc';
    context.fillRect(x, y, 2, 2);
  }
  context.globalAlpha = 1;

  for (const [color, top, wave, length] of [
    ['#8d77a3', 0.64, 22, 190],
    ['#62638f', 0.69, 18, 130],
    ['#43527a', 0.745, 12, 90],
  ] as const) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) {
      context.lineTo(x, top * height + Math.sin(x / length + top * 30) * wave);
    }
    context.lineTo(width, height);
    context.fill();
  }

  for (let home = 0; home < 16; home += 1) {
    const x = 40 + ((home * 263) % (width - 80));
    const y = height * 0.735 + ((home * 29) % 22);
    context.fillStyle = '#34406a';
    context.fillRect(x, y - 12, 18, 14);
    context.beginPath();
    context.moveTo(x - 3, y - 12);
    context.lineTo(x + 9, y - 22);
    context.lineTo(x + 21, y - 12);
    context.fill();
    context.fillStyle = '#ffd98c';
    context.fillRect(x + 6, y - 8, 6, 6);
  }
};

/** 돌을 둥글게 깐 길입니다. */
export const drawCobbles: DrawTexture = (context, width, height) => {
  context.fillStyle = '#5d5873';
  context.fillRect(0, 0, width, height);
  const rows = 10;
  const rowHeight = height / rows;

  for (let row = 0; row < rows; row += 1) {
    const columns = 7;
    const cell = width / columns;

    for (let column = -1; column <= columns; column += 1) {
      const tone = (row * 7 + column * 13 + 40) % 4;
      context.fillStyle = ['#7d7690', '#8a819a', '#736c88', '#837a93'][tone];
      context.beginPath();
      context.roundRect(
        column * cell + (row % 2 ? cell / 2 : 0) + 3,
        row * rowHeight + 3,
        cell - 6,
        rowHeight - 6,
        10,
      );
      context.fill();
    }
  }
};

/** 불 켜진 그림책방의 진열창입니다. */
export const drawBookWindow: DrawTexture = (context, width, height) => {
  const glow = context.createLinearGradient(0, 0, 0, height);
  glow.addColorStop(0, '#ffe7ad');
  glow.addColorStop(1, '#ffd27d');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  const colors = ['#d9573f', '#3f7f6b', '#3d6ea5', '#b76a86', '#e9ad3c', '#8fbfb5'];
  for (let row = 0; row < 2; row += 1) {
    const baseline = height * (0.5 + row * 0.42);
    context.fillStyle = '#a5764a';
    context.fillRect(0, baseline, width, 8);
    for (let book = 0; book < 5; book += 1) {
      const bookHeight = height * (0.25 + ((row * 3 + book) % 3) * 0.04);
      const x = width * (0.06 + book * 0.19);
      context.fillStyle = colors[(row * 2 + book) % colors.length];
      context.fillRect(x, baseline - bookHeight, width * 0.14, bookHeight);
      context.fillStyle = '#fff8e6';
      context.beginPath();
      context.arc(x + width * 0.07, baseline - bookHeight * 0.58, width * 0.036, 0, Math.PI * 2);
      context.fill();
    }
  }
};

/** 스탠드 하나만 켜둔 작업실의 창입니다. */
export const drawStudioWindow: DrawTexture = (context, width, height) => {
  context.fillStyle = '#6a5a86';
  context.fillRect(0, 0, width, height);
  const lamp = context.createRadialGradient(
    width * 0.68,
    height * 0.46,
    4,
    width * 0.68,
    height * 0.5,
    width * 0.55,
  );
  lamp.addColorStop(0, '#fff0bd');
  lamp.addColorStop(0.35, '#ffc877');
  lamp.addColorStop(1, 'rgba(255, 190, 110, 0)');
  context.fillStyle = lamp;
  context.fillRect(0, 0, width, height);

  context.fillStyle = '#f4f1ea';
  for (const [x, y] of [
    [0.08, 0.14],
    [0.23, 0.11],
    [0.38, 0.15],
  ]) {
    context.fillRect(width * x, height * y, width * 0.11, height * 0.26);
  }
  context.strokeStyle = '#7fa9dc';
  context.lineWidth = 2;
  for (const x of [0.1, 0.25, 0.4]) {
    context.strokeRect(width * x, height * 0.2, width * 0.07, height * 0.07);
  }
  context.fillStyle = '#2e2742';
  context.fillRect(0, height * 0.8, width, height * 0.2);
  context.fillRect(width * 0.38, height * 0.56, width * 0.2, height * 0.22);
  context.lineWidth = 6;
  context.strokeStyle = '#2e2742';
  context.beginPath();
  context.moveTo(width * 0.8, height * 0.8);
  context.lineTo(width * 0.84, height * 0.5);
  context.lineTo(width * 0.7, height * 0.36);
  context.stroke();
};

/** 사무실의 창입니다. */
export const drawOfficeWindow: DrawTexture = (context, width, height) => {
  context.fillStyle = '#fbe7b8';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#5d7c9a';
  context.fillRect(width * 0.14, height * 0.5, width * 0.28, height * 0.3);
  context.fillRect(width * 0.56, height * 0.5, width * 0.28, height * 0.3);
  context.fillStyle = '#8a6a4c';
  context.fillRect(0, height * 0.82, width, height * 0.06);
};

/**
 * 간판 글씨를 그립니다. 글자가 길면 판에 맞게 줄입니다.
 */
export const createSignDraw =
  (text: string, background: string, color: string): DrawTexture =>
  (context, width, height) => {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    let size = height * 0.56;
    do {
      context.font = `600 ${size}px Pretendard, 'Apple SD Gothic Neo', sans-serif`;
      size -= 2;
    } while (context.measureText(text).width > width * 0.86 && size > 10);
    context.fillText(text, width / 2, height * 0.53);
  };

/** 인화한 사진이 벽에 붙은 사진관의 진열창입니다. */
export const drawPhotoWindow: DrawTexture = (context, width, height) => {
  context.fillStyle = '#f6e4c4';
  context.fillRect(0, 0, width, height);
  const colors = ['#8fb3d9', '#e7a66b', '#7f9a5b', '#d98c7c', '#5f7da8', '#e9c46a'];
  const columns = 6;
  const cell = width / columns;

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const isTall = (row + column) % 3 === 0;
      const photoWidth = cell * (isTall ? 0.5 : 0.72);
      const photoHeight = height * (isTall ? 0.22 : 0.16);
      const x = cell * (column + 0.5) - photoWidth / 2;
      const y = height * (0.1 + row * 0.25) + ((column * 17) % 9);
      context.fillStyle = '#fffaf0';
      context.fillRect(x - 3, y - 3, photoWidth + 6, photoHeight + 6);
      context.fillStyle = colors[(row * 5 + column * 2) % colors.length];
      context.fillRect(x, y, photoWidth, photoHeight);
      context.fillStyle = 'rgb(60 70 40 / 0.4)';
      context.fillRect(x, y + photoHeight * 0.64, photoWidth, photoHeight * 0.36);
    }
  }
  context.fillStyle = '#6f7649';
  context.fillRect(0, height * 0.88, width, height * 0.12);
};
