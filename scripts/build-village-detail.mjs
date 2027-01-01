/**
 * 마을에 입히는 질감 한 장을 그립니다. 목재는 갤러리 판재에서 읽고 나머지 다섯 표면은 식으로 그립니다.
 *
 * 세로로 겉면 여섯 개, 가로로 세 칸(노멀 x, 노멀 y, 밝기)입니다. 노멀과 밝기를 한 픽셀의 RGB에 섞으면
 * webp가 색을 뭉개면서 요철이 망가져서, 회색 그림으로 나란히 놓습니다.
 *
 * 쓰는 법: node scripts/build-village-detail.mjs public/textures/village_detail.v4.webp
 */
import sharp from 'sharp';

import { INTERIOR_WOOD } from '../src/entities/scene/model/interior-maps.ts';
import { DETAIL_LAYERS } from '../src/entities/walker/model/playcanvas/surface.ts';

const SIZE = 512;
/** 칸마다 둘레에 이어 그린 폭입니다. `create-detail.ts`가 잘라 냅니다. 없으면 webp가 옆 칸의 색을 섞어 이음선이 보입니다. */
const GUTTER = 16;
const CELL = SIZE + GUTTER * 2;

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from));

  return t * t * (3 - 2 * t);
};
const wrap = (value, period) => ((value % period) + period) % period;
/** 늘 같은 그림이 나오도록 난수 대신 번호로 정합니다. 0~1입니다. */
const random = (x, y, seed) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;

  return value - Math.floor(value);
};

/** 가장자리가 이어지는 부드러운 얼룩입니다. 가로와 세로의 칸 수를 따로 받습니다. -1~1입니다. */
const noise = (u, v, columns, rows, seed) => {
  const [x, y] = [u * columns, v * rows];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const at = (dx, dy) => random(wrap(left + dx, columns), wrap(top + dy, rows), seed);
  const [fx, fy] = [smooth(0, 1, x - left), smooth(0, 1, y - top)];
  const upper = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const lower = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;

  return (upper + (lower - upper) * fy) * 2 - 1;
};

/**
 * 아래 줄을 덮으며 겹친 비늘 모양입니다. 기와에 씁니다. `v`가 커지는 쪽이 위입니다.
 *
 * `reach`는 비늘 끝이 아래 줄로 내려온 길이이고, `tip`은 끝이 뾰족한 정도입니다(1이면 둥글어요).
 */
const scales = (u, v, { columns, reach, rows, seed, tip }) => {
  // 아래로 내려온 위 줄의 비늘이 앞에 있어, 위 줄부터 봅니다.
  for (const above of [1, 0]) {
    const row = Math.floor(v * rows) + above;
    const shifted = u * columns + (row % 2) * 0.5;
    const column = Math.floor(shifted);
    const across = (shifted - column) * 2 - 1;
    /** 비늘 끝에서 위로 올라온 거리입니다. */
    const up = v * rows - row + reach * (1 - Math.abs(across) ** (tip * 2));
    if (above === 1 && up < 0) continue;

    return { across, shade: random(wrap(column, columns), wrap(row, rows), seed), up };
  }
};

/**
 * 풀잎 모양의 짧은 붓 자국입니다. 칸마다 방향, 길이, 색을 바꾸고 무늬 끝에서 다시 이어집니다.
 * 넓은 색면 사이로 짧고 밝은 잎과 그 바로 아래의 그늘만 보이게 합니다.
 */
const brush = (u, v, count, seed) => {
  const x = u * count;
  const y = v * count;
  const col = wrap(Math.floor(x), count);
  const row = wrap(Math.floor(y), count);
  const angle = random(col, row, seed) * Math.PI;
  const dx = x - Math.floor(x) - 0.5;
  const dy = y - Math.floor(y) - 0.5;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const across = dy * Math.cos(angle) - dx * Math.sin(angle);
  const length = 0.19 + 0.25 * random(col, row, seed + 1);
  const t = along / length;
  const mark = offset =>
    1 - smooth(0.34, 1, t * t + ((across + offset + 0.05 * t * t) / (0.39 * length)) ** 2);
  return mark(0) * (0.06 + 0.15 * random(col, row, seed + 2)) - mark(0.09) * 0.105;
};

/** 순서는 `create-detail.ts`의 `DETAIL_LAYERS`와 같아야 합니다. `height`는 요철, `tone`은 밝기(-1~1)입니다. */
const SURFACES = {
  /** 겹쳐 칠한 넓은 풀빛과 방향이 다른 두 크기의 잔풀입니다. */
  grass: (u, v) => ({
    height: 0,
    tone:
      noise(u, v, 2, 3, 5) * 0.088 +
      noise(u, v, 5, 4, 7) * 0.065 +
      noise(u, v, 19, 15, 13) * 0.065 +
      noise(u, v, 45, 51, 31) * 0.045 +
      brush(u, v, 29, 15) +
      brush(u + 0.17, v + 0.34, 53, 20) * 0.68,
  }),
  /** 밟혀서 다져진 흙입니다. */
  dirt: (u, v) => ({
    height: noise(u, v, 5, 5, 1) * 5 + noise(u, v, 11, 11, 2) * 1.6,
    tone: noise(u, v, 4, 4, 3) * 0.12 + noise(u, v, 9, 9, 4) * 0.08,
  }),
  /** 손으로 다듬은 돌입니다. */
  stone: (u, v) => ({
    height: noise(u, v, 4, 4, 1) * 7 + noise(u, v, 9, 9, 2) * 2.4,
    tone: noise(u, v, 3, 3, 3) * 0.14 + noise(u, v, 8, 8, 4) * 0.07,
  }),
  /** 흙손 자국이 옅게 남은 벽입니다. */
  plaster: (u, v) => ({
    height: noise(u, v, 4, 7, 1) * 3,
    tone: noise(u, v, 3, 4, 2) * 0.07,
  }),
  /** 갤러리 판재는 아래에서 원본의 결을 그대로 옮깁니다. */
  wood: null,
  /** 끝이 둥근 두툼한 기와입니다. */
  roof: (u, v) => {
    const { across, shade, up } = scales(u, v, {
      columns: 6,
      reach: 0.34,
      rows: 6,
      seed: 1,
      tip: 1.3,
    });
    const edge = smooth(0, 0.16, up);
    const joint = smooth(1, 0.8, Math.abs(across));

    return {
      height: edge * joint * 9 + (1 - across ** 2) * 9 - up * 5,
      tone: (shade - 0.5) * 0.3 + (edge * joint - 1) * 0.42 + smooth(0.3, 1.3, up) * -0.28,
    };
  },
};

const [output] = process.argv.slice(2);
if (!output) throw new Error('저장할 자리를 적어 주세요.');

// 단면을 제외한 상단 3/4만 쓰고, 원래 나무색이 남도록 빨강 채널에서 명암만 옮깁니다.
const wood = sharp(`public${INTERIOR_WOOD.path}`);
const { width, height } = await wood.metadata();
const grain = await wood
  .extract({ left: 0, top: 0, width, height: height * 0.75 })
  .resize(SIZE, SIZE, { fit: 'fill', kernel: 'linear' })
  .extractChannel('red')
  .raw()
  .toBuffer();

const layers = DETAIL_LAYERS.map(name => SURFACES[name]);
const sheet = Buffer.alloc(CELL * 3 * CELL * layers.length);
layers.forEach((draw, layer) => {
  // 두 배로 그려 줄여서 가장자리의 계단을 없앱니다.
  const samples = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const [x, y] = [index % SIZE, Math.floor(index / SIZE)];
    if (draw === null) return { height: 0, tone: ((grain[index] - 210) * 0.6) / 127 };
    const parts = [0.25, 0.75].flatMap(dy =>
      [0.25, 0.75].map(dx => draw((x + dx) / SIZE, (y + dy) / SIZE)),
    );

    return {
      height: parts.reduce((sum, { height }) => sum + height, 0) / 4,
      tone: parts.reduce((sum, { tone }) => sum + tone, 0) / 4,
    };
  });
  const heightAt = (x, y) => samples[wrap(y, SIZE) * SIZE + wrap(x, SIZE)].height;
  for (let row = 0; row < CELL; row += 1) {
    for (let column = 0; column < CELL; column += 1) {
      const [x, y] = [wrap(column - GUTTER, SIZE), wrap(row - GUTTER, SIZE)];
      const slopeX = (heightAt(x - 1, y) - heightAt(x + 1, y)) / 2;
      const slopeY = (heightAt(x, y - 1) - heightAt(x, y + 1)) / 2;
      const length = Math.hypot(slopeX, slopeY, 1);
      const to = (layer * CELL + row) * CELL * 3 + column;
      [slopeX / length, slopeY / length, samples[y * SIZE + x].tone].forEach((value, panel) => {
        sheet[to + CELL * panel] = Math.round(clamp(128 + value * 127, 0, 255));
      });
    }
  }
});

const { size } = await sharp(sheet, {
  raw: { channels: 1, height: CELL * layers.length, width: CELL * 3 },
})
  .webp({ effort: 6, quality: 80 })
  .toFile(output);
process.stdout.write(`${output}: ${Math.round(size / 1024)}KB\n`);
