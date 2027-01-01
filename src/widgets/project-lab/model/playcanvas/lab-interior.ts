import { lathe, type Point, polar, ring } from '@/entities/walker/model/playcanvas/room-shapes';
import { box, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

export const WALL_LIGHTS = [214, 179] as const;
export const WINDOWS = [148, 194, 254] as const;

/** 황동 몰딩과 창살 사이로 실내 공용 풍경이 보이도록 앞쪽에 틀을 둡니다. */
const windowFrame = (batch: ShapeBatch, a: number) => {
  const yaw = a - 180;
  const face: Point = [90, yaw, 0];
  batch.add(ring(0.874, 0.686, 0.18, 52), {
    at: polar(5.835, a, 3.15),
    turn: face,
    color: '#945022',
    surface: 'wood',
  });
  batch.add(ring(0.834, 0.69, 0.154, 52), {
    at: polar(5.78, a, 3.15),
    turn: face,
    color: '#e4a443',
    finish: 'brass',
  });
  for (const vertical of [false, true]) {
    const h = vertical ? 1.4 : 0.125;
    batch.add(box(vertical ? 0.125 : 1.4, h, 0.111, 0.022), {
      at: polar(vertical ? 5.785 : 5.79, a, 3.15 - h / 2),
      turn: [0, yaw, 0],
      surface: 'wood',
      color: '#94532b',
    });
  }
};

/** 앞판과 좌우 베벨만 만듭니다. 상하는 몰딩에 묻히고, 양옆은 이웃한 널과 겹칩니다. */
const wallPlank = () => {
  const half = 0.263 / 2;
  const front = -0.085 / 2;
  const cut = 0.014;
  // 단면을 왼쪽에서 오른쪽으로 올립니다. 세 번째 값은 모서리에서 회전하는 법선의 x 성분입니다.
  const profile = [
    [-half, front + cut, -1],
    [-half + cut, front, 0],
    [half - cut, front, 0],
    [half, front + cut, 1],
  ];
  const positions: number[] = [],
    normals: number[] = [],
    wrap: number[] = [],
    indices: number[] = [];
  const rims = new Set<number>();
  for (let side = 0; side < 3; side++) {
    const start = positions.length / 3;
    for (const [x, z, nx] of [profile[side], profile[side + 1]]) {
      for (const y of [cut, 1.56 - cut]) {
        if (side !== 1) rims.add(positions.length / 3);
        positions.push(x, y, z);
        normals.push(nx, 0, nx === 0 ? -1 : 0);
        // 판재 앞면에서 양쪽 사선으로 넘어갈 때 늘어난 거리까지 이어서 펼칩니다.
        wrap.push(-x - nx * (Math.SQRT2 - 1) * cut, y);
      }
    }
    indices.push(start, start + 1, start + 3, start, start + 3, start + 2);
  }
  return { positions, normals, indices, rims, wrap, openWrap: true };
};

/** 벽 밖으로 파묻히는 뒤쪽과 모서리 두 면을 제외한 원형 몰딩입니다. */
const wallTrim = (inner: number, height: number) => {
  const h = height / 2;
  const bevel = 0.026;
  const edge = 6.04 - bevel;
  return lathe(
    [
      [edge, h, 1.07],
      [inner + bevel, h],
      [inner, h - bevel],
      [inner, -h + bevel, 0.84],
      [inner + bevel, -h],
      [edge, -h],
    ],
    120,
    60,
    300,
  );
};

/** 둥근 벽을 따라 회벽과 올리브색 세로 판재, 기둥, 둥근 창과 황동 벽등을 놓습니다. */
export const addLabWalls = (wall: ShapeBatch, batch: ShapeBatch) => {
  wall.add(
    lathe(
      [
        [6, 4.65, 0.76],
        [6, 4.32, 1],
        [6, 2.1],
        [6, 1.48, 0.87],
        [6, 0],
      ],
      120,
      60,
      300,
    ),
    { color: '#f6d5ad', surface: 'plaster' },
  );
  const plank = wallPlank();
  for (let i = 0; i < 96; i++) {
    const a = 61.25 + i * 2.5;
    wall.add(plank, {
      at: polar(5.945, a, 0),
      turn: [0, a, 0],
      color: ['#717945', '#6d7542', '#737947'][i % 3],
      surface: 'wood',
    });
  }
  for (const [height, r, y, color] of [
    [0.19, 5.8, 0.1, '#555e38'],
    [0.14, 5.8, 1.55, '#80874d'],
    [0.13, 5.78, 4.47, '#733b23'],
    [0.2, 5.69, 4.605, '#a36338'],
  ] as const)
    wall.add(wallTrim(r, height), { at: [0, y, 0], color, surface: 'wood' });
  for (const a of [90, 135, 168, 210, 237, 270]) {
    for (const [w, h, y] of [
      [0.36, 4.45, 0],
      [0.51, 0.24, 0],
      [0.46, 0.18, 4.07],
      [0.56, 0.21, 4.23],
      [0.66, 0.16, 4.36],
    ]) {
      wall.add(box(w, h, w * 0.9, 0.036), {
        at: polar(5.83, a, y),
        color: '#9c5831',
        turn: [0, a, 0],
        surface: 'wood',
      });
    }
  }
  for (const angle of WINDOWS) windowFrame(batch, angle);
  for (const a of WALL_LIGHTS) {
    batch.add(post(0.17, 0.14, 24), {
      at: polar(5.92, a, 3.15),
      turn: [90, a - 180, 0],
      color: '#ae692a',
      finish: 'brass',
    });
    batch.add(post(0.058, 0.32, 12), {
      at: polar(5.76, a, 3.15),
      turn: [90, a - 180, 0],
      color: '#c78534',
      finish: 'brass',
    });
    batch.add(post(0.056, 0.18, 12), {
      at: polar(5.61, a, 3.23),
      color: '#d69936',
      finish: 'brass',
    });
    batch.add(post(0.126, 0.085, 24), {
      at: polar(5.61, a, 3.31),
      color: '#d1923c',
      finish: 'brass',
    });
  }
};
