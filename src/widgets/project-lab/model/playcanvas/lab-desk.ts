import { type AppBase, Entity, type Material } from 'playcanvas';

import {
  type DeskBatch,
  deskBatch,
  fillet,
  mountPart,
} from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, rod } from '@/entities/walker/model/playcanvas/room-shapes';
import { archOutline, ball, extrude, post } from '@/entities/walker/model/playcanvas/shape-batch';
import { DESK, DESKTOP, STOOL } from '@/widgets/project-lab/model/lab-walk';
import { createLabComputer } from '@/widgets/project-lab/model/playcanvas/lab-computer';

const BRASS = { color: '#e9a440', finish: 'brass' } as const;
const WALNUT = '#97502e';

/** 두 서랍장과 그 사이의 뒷판입니다. 상판 윗면을 y=0에 맞춥니다. */
const addCabinets = ({ block, add }: DeskBatch) => {
  block([0, -0.139, 0.375], [10, 0.278, 5.85], '#b56a3c', 0.115, true);
  block([0, -0.294, 0.375], [9.78, 0.106, 5.66], WALNUT, 0.043, true);
  block([0, -1.645, -2.04], [5.1, 2.65, 0.21], '#71391e', 0.025, true);
  for (let i = -5; i <= 5; i += 1)
    block([i * 0.44, -1.645, -1.909], [0.434, 2.64, 0.086], '#874225', 0.014, true);
  for (const y of [-0.46, -2.94]) block([0, y, -1.84], [5.09, 0.238, 0.184], WALNUT, 0.046, true);

  const handle = lathe(
    [
      [0, 0],
      [0.288, 0, 0.48],
      [0.328, 0.012, 0.65],
      [0.329, 0.045],
      [0.305, 0.147],
      [0.236, 0.25],
      [0.13, 0.319],
      [0, 0.345],
    ],
    14,
    -90,
    90,
  );
  const trim = extrude(archOutline(0.76, 0.42), 0.084, 0.028);
  for (const x of [-3.565, 3.565]) {
    block([x, -1.65, 0.364], [2.38, 2.7, 5.19], WALNUT, 0.074, true);
    block([x, -3.047, 0.364], [2.52, 0.306, 5.38], '#8f4c2b', 0.07, true);
    block([x, -2.919, 0.364], [2.47, 0.12, 5.32], '#b26335', 0.043, true);
    block([x, -1.59, 2.961], [2.19, 2.55, 0.078], '#603120');
    for (const side of [-1, 1])
      block([x + side * 1.116, -1.59, 2.981], [0.166, 2.58, 0.143], '#a75b30', 0.031, true);
    for (const y of [-0.955, -2.206]) {
      block([x, y, 3.016], [2.062, 1.22, 0.165], '#b36636', 0.061, true);
      block([x, y, 3.104], [1.893, 1.038, 0.067], '#a45830', 0.029, true);
      add(trim, { at: [x, y - 0.15, 3.161], scale: [0.84, 0.83, 1], color: '#7e421b' });
      add(handle, { at: [x, y - 0.13, 3.195], ...BRASS, scale: [0.84, 0.83, 0.58] });
    }
  }
};

/** 키 사이에 간격을 남기고 아래 줄의 일곱 칸을 스페이스바로 채웁니다. */
const addKeyboard = ({ block }: DeskBatch) => {
  block([-0.349, 0.083, 1.663], [2.964, 0.166, 1.124], '#dcba87', 0.073);
  block([-0.349, 0.152, 1.661], [2.967, 0.127, 1.105], '#ffe8b7', 0.061);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 13; col += 1) {
      if (row === 3 && col > 1 && col < 9) continue;
      const tint = row === 0 || col === 12 ? '#dbc096' : '#fff1c9';
      block([-1.603 + col * 0.209, 0.258, 1.3 + row * 0.24], [0.189, 0.105, 0.205], tint, 0.032);
    }
  }
  block([-0.558, 0.258, 2.02], [1.44, 0.105, 0.205], '#fff1c9', 0.036);
};

/** 손바닥 받침과 두 버튼 사이로 휠이 드러나는 유선 마우스입니다. */
const addMouse = (batch: DeskBatch) => {
  const { block, add } = batch;
  const x = 1.64;
  const sole = lathe(
    [
      [0, 0],
      [0.253, 0],
      [0.292, 0.032],
      [0.298, 0.081],
      [0.282, 0.103],
      [0, 0.103],
    ],
    24,
  );
  const shell = lathe(
    [
      [0, 0.068],
      [0.283, 0.068],
      [0.309, 0.091],
      [0.314, 0.166],
      [0.291, 0.232],
      [0.233, 0.279],
      [0.121, 0.312],
      [0, 0.322],
    ],
    24,
  );
  add(sole, { at: [x, 0, 1.79], scale: [1, 1, 1.38], color: '#a7784f' });
  add(shell, { at: [x, 0, 1.813], scale: [1, 1, 1.27], color: '#ffe6b5' });
  block([x, 0.176, 1.545], [0.525, 0.208, 0.402], '#9c724d', 0.101);
  for (const side of [-1, 1]) {
    block([x + side * 0.151, 0.231, 1.517], [0.249, 0.199, 0.376], '#fff1cc', 0.095);
  }
  add(post(0.094, 0.083, 16), { at: [x, 0.274, 1.563], turn: [0, 0, 90], color: '#865437' });
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.46;
    block(
      [x, 0.274 + 0.092 * Math.cos(angle), 1.563 + 0.092 * Math.sin(angle)],
      [0.079, 0.017, 0.02],
      '#c98b57',
      0.006,
    );
  }

  // 양 끝에 고무 마개를 끼우고 가운데가 상판에 닿도록 선을 휘게 합니다.
  add(post(0.054, 0.149, 10), { at: [x, 0.145, 1.326], turn: [90, 0, 0], color: '#b58453' });
  block([x, 0.208, 0.298], [0.166, 0.109, 0.186], '#b97e46', 0.036);
  let last: [number, number, number] = [x, 0.145, 1.264];
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const point: [number, number, number] = [
      x + 0.472 * Math.sin(Math.PI * t) ** 2,
      0.037 + 0.108 * (1 - t) ** 5 + 0.171 * t ** 5,
      1.264 - 0.886 * t,
    ];
    rod(batch, last, point, 0.031, '#ffd69e');
    last = point;
  }
};

/** 모니터 옆의 작은 도자기 통에 길이와 각도가 다른 색연필을 세웁니다. */
const addPencils = ({ add }: DeskBatch) => {
  const at = [2.59, 0, -0.48] as const;
  add(
    lathe(
      [
        [0, 0],
        [0.207, 0],
        [0.238, 0.036],
        [0.277, 0.575],
        [0.254, 0.603],
        [0.222, 0.603],
        [0.2, 0.21, 0.5],
        [0, 0.21, 0.5],
      ],
      20,
    ),
    { at, color: '#498680' },
  );
  add(post(0.278, 0.038, 20), { at: [at[0], 0.523, at[2]], color: '#eec078' });
  const wood = lathe(
    [
      [0.052, 0],
      [0.013, 0.116],
      [0, 0.116],
    ],
    8,
  );
  const tip = lathe(
    [
      [0.022, 0],
      [0, 0.068],
    ],
    8,
  );
  for (const [x, z, h, angle, color] of [
    [-0.117, 0.029, 1.138, 12, '#df6043'],
    [0, -0.101, 1.29, -2, '#ffbe3c'],
    [0.112, 0.048, 1.01, -13, '#3b72ab'],
  ] as const) {
    const turn = [0, 0, angle] as const;
    /** 연필심과 나무 부분을 몸통과 같은 축 위에 놓습니다. */
    const center = (y: number) =>
      [at[0] + x - (y - 0.56) * Math.tan((angle * Math.PI) / 180), y, at[2] + z] as const;
    add(post(0.053, h - 0.25, 8), { at: center((h + 0.25) / 2), turn, color });
    add(wood, {
      at: center(h - 0.019),
      turn,
      color: '#f1cf9d',
      surface: 'wood',
      finish: 'rawWood',
    });
    add(tip, { at: center(h + 0.065), turn, color });
  }
};

/** 스탠드 전구는 첫 번째 스위치를 따르고 황동 받침과 당김줄은 주변 빛을 받습니다. */
const addLamp = (app: AppBase, root: Entity, batch: DeskBatch, bulbs: Material) => {
  const stem = lathe(
    [
      [0, 0.005],
      [0.611, 0.005],
      [0.652, 0.041],
      [0.638, 0.112],
      [0.53, 0.175],
      [0.405, 0.18],
      [0.34, 0.25],
      [0.16, 0.34],
      [0.132, 0.44],
      [0.076, 0.52],
      [0.076, 2.14],
      [0.132, 2.185],
      [0, 2.19],
    ],
    24,
  );
  batch.add(stem, { at: [3.76, 0, -1.79], ...BRASS });
  batch.add(ball(0.15), {
    at: [3.76, 0.451, -1.79],
    scale: [1, 1.24, 1],
    color: '#f1b449',
    finish: 'brass',
  });
  batch.block([3.76, 2.53, -1.69], [1.77, 0.72, 1], '#478152', 0.32, 'glass');
  for (const side of [-1, 1])
    batch.add(post(0.106, 0.148, 12), {
      at: [3.76 + side * 0.876, 2.53, -1.69],
      turn: [0, 0, 90],
      ...BRASS,
    });
  batch.add(post(0.018, 0.76, 8), { at: [4.38, 1.93, -1.63], ...BRASS });
  batch.add(ball(0.069, 7), {
    at: [4.38, 1.57, -1.63],
    scale: [1, 1.25, 1],
    color: '#ffc44b',
    finish: 'brass',
  });

  const glass = deskBatch(DESKTOP.scale);
  glass.add(fillet([1.55, 0.21, 0.84], 0.1), {
    at: [3.76, 2.204, -1.67],
    color: '#ffecab',
    bulb: 0,
  });
  mountPart(app, root, 'banker-light', glass.build(app.graphicsDevice), bulbs, false);
};

/**
 * 연구실 책상을 로컬 좌표로 만듭니다. 배치와 공용 재질의 수명은 방이 관리합니다.
 * update에 보이는 여덟 칸과 선택한 번호를 넘기면, 다 읽었을 때만 칸 번호를 돌려줍니다.
 */
export const createLabDesk = (app: AppBase, material: Material, bulbs: Material) => {
  const root = new Entity('project-desk', app);
  const base = deskBatch(DESK.scale);
  addCabinets(base);
  // 상판 아래 가구만 세로로 조정합니다. 컴퓨터와 디스켓은 원래 종횡비를 유지합니다.
  const rise = DESK.y / 3.2;
  const { x, z, radius } = STOOL;
  const seatBase = (STOOL.height - DESK.y) / rise - 0.45;
  const legHeight = 3.2 + seatBase - 0.09;
  const seat = lathe(
    [
      [0, 0],
      [0.69, 0],
      [radius, 0.09],
      [radius, 0.32],
      [0.69, 0.41],
      [0.56, 0.45],
      [0, 0.45],
    ],
    32,
  );
  base.add(seat, { at: [x, seatBase, z], color: '#83964c', finish: 'cloth' });
  base.add(post(0.675, 0.12, 32), { at: [x, seatBase - 0.05, z], color: WALNUT, surface: 'wood' });
  for (const side of [-1, 1])
    for (const front of [-1, 1]) {
      base.add(post(0.11, legHeight, 12), {
        at: [x + side * 0.42, -3.2 + legHeight / 2, z + front * 0.42],
        color: WALNUT,
        surface: 'wood',
        turn: [-front * 9, 0, side * 9],
      });
    }
  mountPart(app, root, 'furniture', base.build(app.graphicsDevice), material).setLocalScale(
    1,
    rise / DESK.scale,
    1,
  );
  const desktop = new Entity('desk-items', app);
  const ratio = DESKTOP.scale / DESK.scale;
  desktop.setLocalScale(ratio, ratio, ratio);
  desktop.setLocalPosition(0, 0, (DESKTOP.z - DESK.z) / DESK.scale);
  root.addChild(desktop);
  const batch = deskBatch(DESKTOP.scale);
  addLamp(app, desktop, batch, bulbs);
  addKeyboard(batch);
  addMouse(batch);
  addPencils(batch);
  const update = createLabComputer(app, desktop, material, batch);
  return { root, desktop, update };
};
