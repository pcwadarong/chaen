import { lathe, type Point, polar, ring } from '@/entities/walker/model/playcanvas/room-shapes';
import {
  box,
  extrude,
  post,
  type ShapeBatch,
} from '@/entities/walker/model/playcanvas/shape-batch';
import { LAB_STAIRS } from '@/widgets/project-lab/model/lab-walk';

const GOLD = { color: '#e7a444', finish: 'brass' } as const;
const GREEN = '#31584b';
const X = -3.12,
  Z = -2.55;
// 기본 고도 60도에서 접안렌즈가 발판 위 약 98cm에 놓입니다.
const AXIS = 2.74;
export const PLATFORM_LIGHTS = [-1, 1].map((side): Point => [X + side * 1.14, 1.936, Z + 1.16]);

/** 원형 난간 앞을 계단 폭만큼 비우고 절단면은 황동 등이 달린 기둥 속에 숨깁니다. */
export const addLabPlatform = (batch: ShapeBatch) => {
  const center: Point = [X, 0, Z];
  batch.add(post(1.61, 0.82, 64), { at: [X, 0.41, Z], surface: 'wood', color: '#8e4d29' });
  for (let i = 0; i < 36; i++) {
    const a = i * 10;
    const [x, , z] = polar(1.6, a, 0);
    batch.add(box(0.28, 0.76, 0.067, 0.011), {
      at: [X + x, 0.06, Z + z],
      turn: [0, a, 0],
      color: i % 2 ? '#a25a32' : '#a66034',
      surface: 'wood',
    });
  }
  batch.add(ring(1.66, 1.57, 0.14, 64), { at: [X, 0.08, Z], surface: 'wood', color: '#824322' });
  batch.add(
    lathe(
      [
        [1.6, 0.77],
        [1.65, 0.79],
        [1.65, 0.873],
        [1.623, 0.9, 1.05],
        [0, 0.9],
      ],
      64,
    ),
    { at: center, surface: 'wood', color: '#d68b50' },
  );
  const { count, rise, run, curve, width, lip } = LAB_STAIRS;
  const board = 0.065;
  const panel = rise - board + 0.025;
  for (let i = 0; i < count; i++) {
    const height = (i + 1) * rise;
    const front = LAB_STAIRS.front - i * run;
    const depth = front + 1.38;
    // 난간의 원호를 따라 계단의 앞코만 둥글게 내밉니다.
    const tread = (width: number, lip: number, h: number) =>
      extrude(
        [
          [-width, depth],
          ...Array.from({ length: 9 }, (_, i) => {
            const t = i / 4 - 1;
            return [t * width, curve * t * t - lip] as const;
          }),
          [width, depth],
        ],
        h,
        0.024,
      );
    batch.add(tread(1.025, 0, panel), {
      at: [X, height - rise + panel / 2, front],
      turn: [-90, 0, 0],
      color: '#9e572f',
      surface: 'wood',
    });
    batch.add(tread(width, lip, board), {
      at: [X, height - board / 2, front],
      turn: [-90, 0, 0],
      color: '#d7894e',
      surface: 'wood',
    });
  }
  // 난간 양 끝은 계단 옆 두 기둥으로 덮습니다.
  for (const y of [0.95, 1.59])
    batch.add(ring(1.64, 1.47, 0.108, 46, 44, 316), {
      at: [X, y, Z],
      color: '#ac6538',
      surface: 'wood',
    });
  const bar = box(0.11, 0.62, 0.11, 0.018);
  for (let i = 1; i < 19; i++) {
    const a = 44 + (272 * i) / 19;
    const [x, , z] = polar(1.56, a, 0);
    batch.add(bar, {
      at: [X + x, 0.97, Z + z],
      turn: [0, a, 0],
      surface: 'wood',
      color: '#8a492a',
    });
  }
  for (const [x, , z] of PLATFORM_LIGHTS) {
    batch.add(box(0.235, 1.63, 0.245, 0.03), { at: [x, 0, z], surface: 'wood', color: '#98532d' });
    batch.add(box(0.306, 0.11, 0.308, 0.024), {
      at: [x, 1.555, z],
      surface: 'wood',
      color: '#b66932',
    });
    batch.add(post(0.09, 0.13, 16), { at: [x, 1.72, z], ...GOLD });
    batch.add(ring(0.12, 0.016, 0.056, 16), { at: [x, 1.763, z], ...GOLD });
  }
};

/** 황동 띠 밖에 보이는 반구만 돌려 깎고 법선을 구의 중심에서 바깥쪽으로 둡니다. */
const rivetHead = (radius: number) => {
  const profile = Array.from({ length: 4 }, (_, i) => {
    const angle = (i * Math.PI) / 6;
    return [i === 3 ? 0 : radius * Math.cos(angle), radius * Math.sin(angle)] as const;
  });
  const head = lathe(profile, 10);
  return { ...head, normals: head.positions };
};

/** 황동 받침과 초록색 요크, 초점 조절 휠은 관측대 위에 고정됩니다. */
export const addLabMount = (batch: ShapeBatch) => {
  batch.add(
    lathe(
      [
        [0.46, 0.9, 0.69],
        [0.44, 1.04],
        [0.405, 1.07],
        [0.26, 1.07],
      ],
      40,
    ),
    { at: [X, 0, Z], color: GREEN },
  );
  batch.add(ring(0.355, 0.245, 0.124), { at: [X, 1.121, Z], ...GOLD });
  const rivet = rivetHead(0.026);
  for (let i = 0; i < 10; i++) {
    const [x, , z] = polar(0.349, i * 36, 0);
    batch.add(rivet, {
      at: [X + x, 1.12, Z + z],
      turn: [90, i * 36, 0],
      color: '#fcd178',
      finish: 'brass',
    });
  }
  batch.add(
    extrude(
      [
        [-0.27, 0],
        [0.26, 0],
        [0.14, 1.12],
        [0.11, 1.4],
        [-0.22, 1.4],
        [-0.29, 1.12],
      ],
      0.43,
      0.048,
    ),
    { at: [X, 1.12, Z], color: GREEN },
  );
  for (const side of [-1, 1]) {
    const z = Z + side * 0.345;
    batch.add(
      extrude(
        [
          [-0.22, 0],
          [0.17, 0],
          [0.245, 0.45],
          [0.13, 0.59],
          [-0.19, 0.58],
          [-0.27, 0.31],
        ],
        0.134,
        0.034,
      ),
      { at: [X, AXIS - 0.54, z], color: GREEN },
    );
    for (const [r, d, offset, paint] of [
      [0.255, 0.168, 0, { color: GREEN }],
      [0.156, 0.08, 0.105, GOLD],
      [0.078, 0.056, 0.157, { color: '#f2b950', finish: 'brass' }],
    ] as const)
      batch.add(post(r, d, 32), { at: [X, AXIS, z + side * offset], turn: [90, 0, 0], ...paint });
  }
  const x = X + 0.11,
    y = 1.87,
    z = Z + 0.32;
  batch.add(post(0.044, 0.35, 12), {
    at: [x, y, Z + 0.16],
    turn: [90, 0, 0],
    color: '#ad6d34',
    finish: 'brass',
  });
  batch.add(ring(0.142, 0.113, 0.052, 24), { at: [x, y, z], turn: [90, 0, 0], ...GOLD });
  for (let i = 0; i < 3; i++)
    batch.add(box(0.248, 0.019, 0.02, 0.004), { at: [x, y, z], turn: [0, 0, 60 * i], ...GOLD });
};

export const LAB_PIVOT: Point = [X, AXIS, Z];

/** 받침 축을 원점으로 삼은 경통입니다. +Y가 대물렌즈 쪽이라 축 하나만 돌려 접안부까지 움직입니다. */
export const addLabTube = (batch: ShapeBatch) => {
  batch.add(
    lathe(
      [
        [0.13, -0.59],
        [0.242, -0.56],
        [0.269, 0.67],
        [0.3, 0.71],
        [0.325, 3.88],
        [0.35, 3.92],
        [0.35, 4.36],
      ],
      40,
    ),
    { color: '#ffe3b7' },
  );
  const rivet = rivetHead(0.038);
  for (const [y, r, h] of [
    [-0.55, 0.254, 0.116],
    [0.675, 0.314, 0.159],
    [2.08, 0.357, 0.18],
    [4.28, 0.413, 0.24],
  ]) {
    batch.add(ring(r, r - 0.078, h, 40), { at: [0, y, 0], ...GOLD });
    if (y < 0) continue;
    for (let i = 0; i < 10; i++)
      batch.add(rivet, {
        at: polar(r - 0.01, i * 36, y),
        turn: [90, i * 36, 0],
        color: '#fcc362',
        finish: 'brass',
      });
  }
  for (const [y, r, h, color, finish] of [
    [-0.675, 0.15, 0.16, '#98734d', 'brass'],
    [-0.845, 0.123, 0.225, '#433931', undefined],
    [-0.96, 0.131, 0.057, '#342d30', undefined],
    [-0.989, 0.089, 0.008, '#9376ad', 'glass'],
    [4.37, 0.34, 0.04, '#4c9db4', 'glass'],
  ] as const)
    batch.add(post(r, h, 30), { at: [0, y, 0], color, finish });
};
