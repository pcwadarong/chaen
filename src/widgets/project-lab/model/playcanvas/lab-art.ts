import type { ProjectListItem } from '@/entities/project/model/types';

type Canvas = CanvasRenderingContext2D;
const GOLD = '#ffe6a7';
const PAPER = '#fff1cc';
export const DISK_INKS = [
  '#476874',
  '#966253',
  '#ad803e',
  '#476a5a',
  '#716378',
  '#b46e59',
  '#477571',
  '#a56b43',
] as const;

/** 한글은 글자 단위로 줄이고, 영문 제목은 좁은 라벨에 맞춰 말줄임합니다. */
const title = (c: Canvas, text: string, y: number, width: number, size: number) => {
  c.textAlign = 'center';
  c.font = '900 ' + size + 'px monospace';
  const letters = Array.from(text.trim());
  let line = letters.slice(0, 48).join('');
  if (c.measureText(line).width > width * 1.45 || letters.length > 48) {
    while (line && c.measureText(line + '…').width > width * 1.45)
      line = Array.from(line).slice(0, -1).join('');
    line += '…';
  }
  c.fillText(line, c.canvas.width / 2, y, width);
};

/** 꽂이에 겹쳐 놓았을 때도 바깥으로 나온 종이 한 줄에서 제목을 읽습니다. */
export const drawDiskLabel = (c: Canvas, text: string) => {
  c.fillStyle = PAPER;
  c.beginPath();
  c.roundRect(0, 0, c.canvas.width, c.canvas.height, 14);
  c.fill();
  c.fillStyle = '#493422';
  title(c, text, 112, 466, 84);
};

/** 디스크에 담긴 작은 풍경을 64×36 격자에 그립니다. 네트워크로 이미지를 읽지 않아도 됩니다. */
const landscape = (c: Canvas, slot: number) => {
  const pixel = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(192 + x * 6, 50 + y * 6, w * 6, h * 6);
  };
  pixel(0, 0, 64, 36, ['#567ca4', '#81c0c5', '#afe1e9'][slot]);
  pixel(0, 27, 64, 9, slot === 0 ? '#e9fff7' : '#8ca65c');
  if (slot === 1) {
    pixel(42, 4, 9, 9, GOLD);
    for (let x = 0; x < 64; x += 1) {
      const high = 13 + Math.round(7 * Math.sin(x * 0.12));
      const low = 6 - Math.round(3 * Math.cos(x * 0.1));
      pixel(x, 36 - high, 1, high, '#468766');
      pixel(x, 36 - low, 1, low, '#265b46');
    }
    return;
  }
  for (const x of [6, 15, 51, 58]) {
    pixel(x, 18, 2, 12, '#76452a');
    for (let j = 0; j < 6; j += 1)
      pixel(x - j, 10 + j * 2, 2 * j + 1, 3, slot ? '#427d4c' : '#275460');
  }
  if (slot === 2) {
    pixel(23, 16, 20, 14, GOLD);
    pixel(30, 21, 5, 9, '#855234');
    pixel(38, 5, 3, 8, '#aa6130');
    for (let j = 0; j < 12; j += 1) pixel(32 - j, 6 + j, 2 * j + 2, 1, '#c1583a');
  } else {
    for (let j = 1; j < 13; j += 1) pixel(j * 5, 2 + ((j * 7) % 18), 1, 1, '#fff');
    pixel(26, 19, 12, 11, '#fff');
    pixel(28, 12, 8, 8, '#efffff');
    pixel(26, 19, 13, 3, '#ed634a');
    pixel(30, 15, 1, 1, '#0b242b');
    pixel(34, 15, 1, 1, '#0b242b');
    pixel(29, 9, 6, 4, '#fb876b');
  }
};

/** 둥근 브라운관에 대기 문구나 실제 프로젝트 제목과 설명을 띄우고 얇은 주사선을 입힙니다. */
export const drawMonitor = (
  c: Canvas,
  slot: number,
  item: ProjectListItem | undefined,
  busy: boolean,
) => {
  const glow = c.createRadialGradient(380, 230, 50, 370, 220, 475);
  glow.addColorStop(0, slot === 0 ? '#335887' : '#215451');
  glow.addColorStop(1, '#0b1f28');
  c.fillStyle = glow;
  c.beginPath();
  c.roundRect(0, 0, 768, 480, 37);
  c.fill();
  c.clip();
  if (item) landscape(c, slot % 3);
  c.fillStyle = GOLD;
  if (item) title(c, item.title, item.description ? 358 : 389, 700, 76);
  else {
    c.textBaseline = 'middle';
    title(c, busy ? '· · ·' : 'PROJECTS', 240, 700, 96);
  }
  if (item?.description) {
    c.fillStyle = '#def3d5';
    title(c, item.description, 423, 698, 34);
  }
  c.fillStyle = '#02152425';
  for (let y = 4; y < 480; y += 6) c.fillRect(0, y, 768, 2);
};
