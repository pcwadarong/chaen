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

// 손가락 끝에서 퍼지는 점까지 같은 격자에 맞춘 클릭 커서입니다.
const HAND = [
  '     #      ',
  '  #  #  #   ',
  '   #   #    ',
  '     ##     ',
  '##   ##  ## ',
  '     ##     ',
  '     ## ##  ',
  '     ## ## #',
  ' ##  #######',
  '  ##########',
  '   #########',
  '    ########',
  '     ###### ',
  '     ###### ',
];

/** 손 모양과 번역된 문구의 폭을 합쳐 브라운관 가운데에 맞춥니다. */
const drawOpen = (c: Canvas, label: string, y: number) => {
  c.font = 'bold 46px sans-serif';
  c.textAlign = 'left';
  c.fillStyle = '#a9f2dd';
  const textOffset = HAND[0].length * 5 + 16;
  const x = Math.round((c.canvas.width - textOffset - c.measureText(label).width) / 2);
  c.fillText(label, x + textOffset, y);
  HAND.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] === '#') c.fillRect(x + i * 5, y - 40 + j * 5, 5, 5);
  });
};

/** 디스켓의 제목은 라벨에만 두고 모니터에는 작은 표지와 열기 안내를 한 줄씩 배치합니다. */
export const drawMonitor = (
  c: Canvas,
  openLabel: string | undefined,
  busy: boolean,
  cover: HTMLCanvasElement | null | 'loading',
) => {
  const glow = c.createRadialGradient(380, 230, 50, 370, 220, 475);
  glow.addColorStop(0, openLabel ? '#223d58' : '#215451');
  glow.addColorStop(1, '#0b1f28');
  c.fillStyle = glow;
  c.beginPath();
  c.roundRect(0, 0, 768, 480, 37);
  c.fill();
  c.clip();
  c.textBaseline = 'middle';
  if (openLabel) {
    if (cover && cover !== 'loading') {
      // 원래 눈사람 그림과 비슷한 높이로, 한 도트를 정수 배율로 키웁니다.
      c.imageSmoothingEnabled = false;
      c.drawImage(cover, 160, 72, 448, 224);
    }
    drawOpen(c, openLabel, cover ? 384 : 240);
  } else {
    c.fillStyle = GOLD;
    title(c, busy ? '· · ·' : 'PROJECTS', 240, 700, 96);
  }
  c.fillStyle = '#02152425';
  for (let y = 4; y < 480; y += 6) c.fillRect(0, y, 768, 2);
};
