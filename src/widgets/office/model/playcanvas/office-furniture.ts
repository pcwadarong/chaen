import { DESK_HEIGHT, FIGURE, SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { addVolume, bookPose, bookPrint } from '@/entities/walker/model/playcanvas/room-book';
import type { DeskBatch } from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, type Point, polar } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, extrude } from '@/entities/walker/model/playcanvas/shape-batch';
import { DOCUMENT_DRAWER, DRAWER_HEIGHT, DRAWER_ROW } from '@/widgets/office/model/office';

const oak = '#af6033',
  honey = '#d58445',
  edge = '#8d4627',
  gold = '#edab49';
const CORAL = '#dd5b3c';
const TEAL = '#2f8c82';

/**
 * 이력서와 포트폴리오가 든 칸의 안쪽입니다. 닫힌 자리를 기준으로 만듭니다.
 * 위로 솟은 서류는 조금만 열려도 보이도록 앞판 바로 뒤에 모읍니다. 더 뒤에 두면 윗칸 앞판을 뚫고 나옵니다.
 */
const documentTray = ({ block }: DeskBatch) => {
  const { x, y } = DOCUMENT_DRAWER;
  for (const sign of [-1, 1])
    block([x + sign * 0.253, y - 0.01, -1.33], [0.037, 0.19, 0.46], oak, 0.006, true);
  block([x, y - 0.098, -1.33], [0.5, 0.02, 0.46], edge, 0.004, true);
  for (const [dx, top, z, width, color] of [
    [-0.03, 0.166, -1.114, 0.36, CORAL],
    [-0.015, 0.204, -1.126, 0.33, '#fff6e0'],
    [0.035, 0.182, -1.141, 0.36, TEAL],
    [0.045, 0.216, -1.153, 0.33, '#fffaf0'],
  ] as const)
    block([x + dx, y + top / 2 - 0.04, z], [width, top + 0.08, 0.009], color, 0.003);
  // 뒤쪽은 서랍을 다 열었을 때만 보이는 빈 색인입니다. 한 줄 높이를 넘지 않습니다.
  for (let k = 0; k < 6; k++)
    block(
      [x, y - 0.005 - k * 0.004, -1.21 - k * 0.046],
      [0.431, 0.18, 0.014],
      ['#f0b951', '#fbe2aa', '#8aa36b'][k % 3],
      0.005,
    );
};

/** 문서가 있는 칸을 멀리서도 알아보게 하는 띠입니다. */
const documentRibbon = ({ add, block }: DeskBatch) => {
  const { x, y } = DOCUMENT_DRAWER;
  const at = x + 0.208;
  const top = y + DRAWER_ROW / 2 - 0.01;
  block([at, top + 0.003, -1.06], [0.08, 0.01, 0.13], CORAL, 0.003, 'cloth');
  add(
    extrude(
      [
        [-0.04, 0],
        [0, 0.032],
        [0.04, 0],
        [0.04, 0.208],
        [-0.04, 0.208],
      ],
      0.008,
      0.002,
    ),
    { at: [at, top - 0.2, -1.001], color: CORAL, finish: 'cloth' },
  );
};

/** 한 칸만 조금 빼서 위쪽에 든 색지와 속판이 보이게 합니다. 손잡이와 이름표는 앞판에 붙습니다. */
const drawers = (batch: DeskBatch, drawer: DeskBatch, documents: DeskBatch) => {
  const { block } = batch;
  const row = DRAWER_ROW;
  block(
    [2.42, DRAWER_HEIGHT / 2 - 0.01, -1.47],
    [1.88, DRAWER_HEIGHT - 0.11, 0.74],
    edge,
    0.035,
    true,
  );
  for (const y of [0.065, DRAWER_HEIGHT - 0.059])
    block([2.42, y, -1.43], [1.94, 0.118, 0.88], y > 0.5 ? honey : oak, 0.034, true);
  for (let i = 0; i < 3; i++) {
    const x = 1.825 + i * 0.595;
    for (let j = 0; j < 3; j++) {
      const y = 0.12 + row * (j + 0.5);
      const open = !i && j === 1;
      const hasDocuments = i === 2 && j === 1;
      const { block, add } = open ? drawer : hasDocuments ? documents : batch;
      const z = open ? -0.892 : -1.053;
      if (open) {
        for (const sign of [-1, 1])
          block([x + sign * 0.253, y - 0.01, -1.017], [0.037, 0.19, 0.216], oak, 0.006, true);
        for (let k = 0; k < 4; k++)
          block(
            [x, y + 0.06 + k * 0.012, -0.955 - k * 0.036],
            [0.431, 0.145, 0.025],
            ['#f0b951', '#fbe2aa', '#74a396', '#d56c40'][k],
            0.006,
          );
      }
      if (hasDocuments) {
        documentTray(documents);
        documentRibbon(documents);
      }
      block([x, y, z], [0.566, row - 0.024, 0.091], i === 1 ? '#b56332' : '#c5733c', 0.017, true);
      add(bookPrint, { at: [x, y + 0.047, z + 0.048], scale: [0.261, 0.115, 1], color: '#9d592c' });
      block([x, y + 0.055, z + 0.069], [0.251, 0.098, 0.022], gold, 0.007, 'brass');
      add(bookPrint, { at: [x, y + 0.055, z + 0.082], scale: [0.198, 0.057, 1], color: '#ffe1a1' });
      add(ball(0.051, 6), { at: [x, y - 0.052, z + 0.071], color: gold, finish: 'brass' });
    }
  }
  block([2.415, 2.129, -1.815], [1.87, 0.099, 0.678], oak, 0.028, true);
  for (let i = 0; i < 6; i++) {
    const x = 1.672 + 0.147 * i;
    addVolume(
      batch,
      bookPose([x, 2.179, -1.559], 0, i === 5 ? -11 : 0),
      i + 2,
      0.138,
      0.378 + 0.035 * (i % 3),
    );
  }
};
/** 3단 서랍과 안으로 한 단 들어간 가림판이 있는 책상입니다. */
const writingDesk = (batch: DeskBatch) => {
  const { block, add } = batch;
  const top = DESK_HEIGHT;
  block([0, top - 0.058, 0], [2.95, 0.116, 1.3], honey, 0.035, true);
  block([0, top - 0.139, 0], [2.824, 0.059, 1.218], edge, 0.012, true);
  block([-0.383, 0.422, 0.49], [1.94, 0.68, 0.164], oak, 0.027, true);
  for (const [width, height, z, color] of [
    [1.75, 0.486, 0.577, edge],
    [1.71, 0.451, 0.585, '#bc6a37'],
  ] as const) {
    const w = width / 2,
      h = height,
      r = 0.08;
    add(
      extrude(
        [
          [-w + r, 0],
          [w - r, 0],
          [w, r],
          [w, h - r],
          [w - r, h],
          [-w + r, h],
          [-w, h - r],
          [-w, r],
        ],
        0.017,
        0.006,
      ),
      { at: [-0.37, 0.408 - h / 2, z], surface: 'wood', color },
    );
  }
  block([-0.39, 0.104, 0.543], [1.99, 0.093, 0.144], edge, 0.018, true);
  for (const z of [-0.496, 0.496]) {
    block([-1.314, 0.438, z], [0.171, 0.72, 0.19], oak, 0.022, true);
    block([-1.314, 0.092, z], [0.235, 0.143, 0.242], oak, 0.027, true);
  }
  block([1.01, 0.41, -0.045], [0.746, 0.72, 1.102], edge, 0.02, true);
  block([1.01, 0.094, 0], [0.834, 0.146, 1.214], oak, 0.024, true);
  for (let j = 0; j < 3; j++) {
    const y = 0.262 + 0.199 * j;
    block([1.01, y, 0.537], [0.68, 0.19, 0.102], '#bd6c39', 0.016, true);
    add(
      lathe(
        [
          [0.108, 0],
          [0.097, 0.037],
          [0.075, 0.065],
          [0.043, 0.081],
          [0, 0.084],
        ],
        14,
        90,
        270,
      ),
      { at: [1.01, y - 0.038, 0.59], turn: [90, 0, 0], color: gold, finish: 'brass' },
    );
  }
};
/** 좌판 높이를 기준으로 등받이를 감싸는 원목 틀과 세 폭의 쿠션을 맞춥니다. */
const deskChair = ({ add, block }: DeskBatch) => {
  const chairZ = -1.066;
  const shoulder = SEAT_HEIGHT + FIGURE.shoulder - FIGURE.hip;
  const backZ = chairZ - 0.29;
  const crest = shoulder + 0.84;
  const seatBase = SEAT_HEIGHT - 0.136;
  // 다리 양 끝은 마루와 좌판 속에 가려지므로 옆면만 남깁니다.
  const leg = lathe(
    [
      [0.036, 0],
      [0.054, seatBase + 0.04],
    ],
    8,
  );
  for (const x of [-0.35, 0.35])
    for (const z of [-0.26, 0.26])
      add(leg, { at: [x, 0, chairZ + z], color: edge, surface: 'wood' });
  block([0, seatBase + 0.068, chairZ], [0.9, 0.136, 0.746], '#556337', 0.06, 'cloth');

  const arm = shoulder - 0.166;
  for (const x of [-0.437, 0.437]) {
    block(
      [x, (seatBase + arm) / 2, chairZ + 0.23],
      [0.081, arm - seatBase, 0.095],
      oak,
      0.015,
      true,
    );
    block([x, arm, chairZ], [0.114, 0.114, 0.63], '#516431', 0.052, 'cloth');
  }

  // 등받이 윗선을 완만하게 휘어 양쪽 모서리까지 이어 줍니다.
  const arch = (x: number) => crest - 0.4 * x * x;
  const outline: [number, number][] = [
    [-0.495, seatBase + 0.05],
    [0.495, seatBase + 0.05],
    [0.495, crest - 0.24],
    [0.487, crest - 0.18],
    [0.46, crest - 0.132],
    ...[0.41, 0.32, 0.2, 0.1, 0, -0.1, -0.2, -0.32, -0.41].map((x): [number, number] => [
      x,
      arch(x),
    ]),
    [-0.46, crest - 0.132],
    [-0.487, crest - 0.18],
    [-0.495, crest - 0.24],
  ];
  add(extrude(outline, 0.136, 0.022), { at: [0, 0, backZ - 0.068], color: oak, surface: 'wood' });

  // 쿠션 앞면만 만듭니다. 양 가장자리를 틀 속으로 말아 넣고 봉제선을 따라 명암을 낮춥니다.
  const profile = [-1, -0.93, -0.72, -0.4, 0, 0.4, 0.72, 0.93, 1];
  for (const panel of [-1, 0, 1]) {
    const positions: number[] = [],
      normals: number[] = [],
      indices: number[] = [],
      shades: number[] = [];
    for (const [level, rise, tilt] of [
      [0, 0, -1],
      [0.035, 0.66, -0.63],
      [0.103, 0.93, -0.21],
      [0.37, 1, 0],
      [0.72, 0.98, 0],
      [0.905, 0.93, 0.19],
      [0.965, 0.74, 0.54],
      [0.993, 0.43, 0.85],
      [1, 0, 1],
    ]) {
      for (const u of profile) {
        const x = (panel * 2 + u) * 0.152;
        const rounding = Math.max(0, (Math.abs(x) - 0.388) / 0.068);
        const top = arch(x) - 0.047 - 0.104 * rounding ** 2;
        const y = SEAT_HEIGHT - 0.038 + (top - SEAT_HEIGHT + 0.038) * level;
        const depth = Math.sqrt(1 - u ** 4);
        const vertex = positions.length / 3;
        const seam = panel * u === 1 ? 0 : 0.068;
        positions.push(x, y, -0.006 + rise * (seam + 0.106 * depth));
        normals.push(u ** 3 + 0.8 * x * tilt, tilt, depth * Math.sqrt(1 - tilt * tilt));
        shades.push(0.72 + 0.28 * depth * rise);
        if (level && u !== -1) {
          const prev = vertex - profile.length;
          indices.push(prev - 1, prev, vertex, prev - 1, vertex, vertex - 1);
        }
      }
    }
    add(
      { positions, normals, indices, shades },
      { at: [0, 0, backZ], color: panel ? '#506233' : '#5b6b37', finish: 'cloth' },
    );
  }

  // 봉제선에 반쯤 묻힌 단추는 뒷면을 생략합니다.
  const button = lathe(
    [
      [0.033, 0],
      [0.029, 0.022],
      [0.02, 0.029],
      [0, 0.031],
    ],
    10,
  );
  for (const x of [-0.152, 0.152])
    add(button, {
      at: [x, crest - 0.27, backZ + 0.099],
      turn: [90, 0, 0],
      color: gold,
      finish: 'brass',
    });
};
/** 바닥 쪽으로 벌어지는 세 발과 둥근 상판으로 게임기 받침을 만듭니다. */
const gameTable = (batch: DeskBatch) => {
  const at: Point = [-2.55, 0, 0.32];
  batch.add(
    lathe(
      [
        [0.114, 0.067],
        [0.137, 0.143],
        [0.089, 0.283],
        [0.081, 0.472],
        [0.136, 0.529],
        [0.145, 0.599],
        [0.431, 0.607],
        [0.479, 0.638],
        [0.48, 0.691],
        [0.457, 0.72],
        [0, 0.72],
      ],
      32,
    ),
    { at, color: '#bd6c3b', surface: 'wood' },
  );
  for (let i = 0; i < 3; i++) {
    const [x, , z] = polar(0.162, 120 * i, 0);
    batch.add(ball(1, 7), {
      at: [at[0] + x, 0.102, at[2] + z],
      scale: [0.068, 0.076, 0.171],
      turn: [19, i * 120, 0],
      color: oak,
      surface: 'wood',
    });
  }
};
/** 정적 소품은 책상과 같은 그리기 묶음에 더합니다. */
export const addOfficeFurniture = (batch: DeskBatch, drawer: DeskBatch, documents: DeskBatch) => {
  drawers(batch, drawer, documents);
  writingDesk(batch);
  deskChair(batch);
  gameTable(batch);
};
