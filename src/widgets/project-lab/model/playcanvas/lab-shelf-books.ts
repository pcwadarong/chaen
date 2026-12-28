import { BoxGeometry, Quat, Vec3 } from 'playcanvas';

import { box, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import {
  type Point,
  polar,
  RAD,
  starFace,
} from '@/widgets/project-lab/model/playcanvas/lab-shapes';

const BINDINGS = [
  '#97482e',
  '#43616a',
  '#ad6b3e',
  '#d6973c',
  '#687041',
  '#81372e',
  '#ab7045',
  '#48695c',
];

/** 표지 안에 묻히는 속지 양옆과 책등에 닿는 앞면은 그리지 않습니다. 각 면의 세 꼭짓점은 같은 법선을 씁니다. */
const bookBlock = (pages: boolean) => {
  const { indices, positions, normals } = new BoxGeometry({ yOffset: 0.5 });
  return {
    positions,
    normals,
    indices: indices.filter(i => normals[i * 3 + 2] <= 0 && (!pages || normals[i * 3] === 0)),
  };
};
const paperBlock = bookBlock(true);
const coverBoard = bookBlock(false);
const GOLD = '#f3bd67';
const star = starFace(true);
const print = {
  positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
  normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
  indices: [0, 1, 2, 0, 2, 3],
};

/** 책을 기울인 다음 선반을 따라 돌립니다. 종이, 표지, 금박의 위치와 면 방향에 같은 회전을 씁니다. */
export const bookPose = (origin: Point, yaw: number, lean = 0) => {
  const rotation = new Quat()
    .setFromEulerAngles(0, yaw, 0)
    .mul(new Quat().setFromEulerAngles(0, 0, lean));
  const angles = rotation.getEulerAngles();
  const turn: Point = [angles.x, angles.y, angles.z];
  /** 책의 로컬 좌표를 선반 좌표로 바꿉니다. */
  const at = (x: number, y: number, z: number): Point => {
    const p = rotation.transformVector(new Vec3(x, y, z));
    return [origin[0] + p.x, origin[1] + p.y, origin[2] + p.z];
  };
  return { at, turn };
};

const SPINE = [
  [-0.5, -0.046, -1],
  [-0.45, -0.011, -0.62],
  [-0.31, 0, 0],
  [0.31, 0, 0],
  [0.45, -0.011, 0.62],
  [0.5, -0.046, 1],
];

/** 책등의 둥근 양쪽 끝과 표지로 넘어가는 부분입니다. 가운데는 금박을 찍을 수 있게 평평하게 둡니다. */
const spine = (w: number, h: number) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  const n = SPINE.length;
  for (const [y, inset, ny, light] of [
    [0, 0.009, -1, 0.8],
    [0.012, 0, 0, 0.92],
    [h - 0.012, 0, 0, 1],
    [h, 0.009, 1, 1.08],
  ]) {
    for (const [x, z, nx] of SPINE) {
      const i = positions.length / 3;
      positions.push(x * (w - inset), y, z - inset);
      normals.push(nx, ny, 1 - Math.abs(nx));
      shades.push(light);
      if (i >= n && i % n) indices.push(i - n - 1, i - n, i, i - n - 1, i, i - 1);
    }
  }
  for (let i = 1; i < n - 1; i++) {
    const top = 3 * n;
    indices.push(0, i + 1, i, top, top + i, top + i + 1);
  }
  return { positions, normals, indices, shades };
};

/** 금박 띠는 책등 정면의 네 점을 따라갑니다. 두께 없이 가장자리만 밝힙니다. */
const band = {
  positions: [0, 1].flatMap(y => SPINE.slice(1, -1).flatMap(([x, z]) => [x, y, z])),
  normals: [0, 1].flatMap(() =>
    SPINE.slice(1, -1).flatMap(([, , nx]) => [nx, 0, 1 - Math.abs(nx)]),
  ),
  indices: [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6],
  shades: [0.74, 0.82, 0.82, 0.74, 0.94, 1.1, 1.1, 0.94],
};

/** 바깥 호와 안쪽 호를 이은 얇은 초승달입니다. */
const moon = {
  positions: [
    0.35, 1, 0, -0.52, 0.75, 0, -0.05, 0.61, 0, -0.9, 0.25, 0, -0.15, 0.15, 0, -0.8, -0.43, 0, 0.08,
    -0.31, 0, -0.35, -0.87, 0, 0.55, -0.54, 0, 0.4, -0.95, 0, 0.94, -0.47, 0,
  ],
  normals: Array.from({ length: 11 }, () => [0, 0, 1]).flat(),
  indices: [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8, 7, 9, 8, 8, 9, 10],
};

/** 라벨, 금박 별, 두 줄 띠를 권마다 달리 조합합니다. 장식은 두께 없이 책장 메시에 합칩니다. */
const gild = (
  batch: ShapeBatch,
  pose: ReturnType<typeof bookPose>,
  w: number,
  h: number,
  index: number,
) => {
  const { at, turn } = pose;
  const style = index % 5;
  const gold = index % 8 === 3 ? '#ffe4a6' : GOLD;
  /** 표지에 인쇄한 선이나 사각 바탕을 얹습니다. */
  const mark = (y: number, width: number, height: number, color: string, z = 0.001) =>
    batch.add(print, { at: at(0, y, z), turn, color, scale: [width, height, 1] });
  if (style !== 2) {
    for (const y of [0.046, h - 0.063]) {
      batch.add(band, { at: at(0, y, 0.001), turn, scale: [w, 0.016, 1], color: gold });
      if (style === 1 || style === 3) mark(y + (y < h / 2 ? 0.031 : -0.015), w * 0.6, 0.006, gold);
    }
  }
  if (style === 0) {
    mark(h * 0.67, w * 0.62, 0.116, '#f3cf96');
    mark(h * 0.67 + 0.014, w * 0.45, 0.011, '#83502b', 0.002);
    mark(h * 0.67 - 0.014, w * 0.28, 0.008, '#83502b', 0.002);
  } else if (style === 1 || style === 4) {
    const y = h * (style === 1 ? 0.63 : 0.52);
    if (style === 4) {
      mark(y, w * 0.61, 0.153, gold);
      mark(y, w * 0.56, 0.14, index % 2 ? '#5a3228' : '#304351', 0.002);
    }
    const crescent = style === 4 && index % 2 === 0;
    batch.add(crescent ? moon : star, {
      at: at(0, y, 0.003),
      turn,
      color: '#ffdb8a',
      scale: crescent ? [0.036, 0.04, 1] : [w * 0.18, 0.052, 1],
    });
  } else if (style === 2) {
    mark(h - 0.091, w * 0.55, 0.012, gold);
    mark(h - 0.118, w * 0.33, 0.007, gold);
  }
};

/** 표지가 감싸는 속지를 살짝 들여 놓고 책등 끝과 표지 모서리를 맞춥니다. */
const volume = (
  batch: ShapeBatch,
  angle: number,
  y: number,
  index: number,
  w: number,
  h: number,
  lean: number,
) => {
  const radius = 5.197 + 0.033 * Math.sin(index * 1.5);
  const pose = bookPose(
    polar(radius, angle, y + (Math.abs(Math.sin(lean * RAD)) * w) / 2),
    angle - 180,
    lean,
  );
  const { at, turn } = pose;
  const color = BINDINGS[index % BINDINGS.length];
  batch.add(paperBlock, {
    scale: [w - 0.025, h - 0.04, 0.382],
    at: at(0, 0.02, -0.235),
    turn,
    color: '#e9c895',
  });
  for (const side of [-1, 1])
    batch.add(coverBoard, {
      scale: [0.015, h - 0.012, 0.405],
      at: at((side * (w - 0.017)) / 2, 0.006, -0.246),
      turn,
      color,
    });
  batch.add(spine(w, h), { at: at(0, 0, 0), turn, color });
  gild(batch, pose, w, h, index);
};

/** 서로 높이와 두께가 다른 장정본을 곡면의 안쪽 폭에 맞게 정렬합니다. 끝의 한 권만 기대어 놓습니다. */
const bookRow = (batch: ShapeBatch, y: number, from: number, to: number, seed: number) => {
  const gap = 0.009;
  const arc = 5.2 * RAD;
  let previousHeight = 0;
  let start = from;
  for (let i = seed; start < to; i++) {
    const width = 0.153 + 0.027 * (i % 4);
    const height = 0.484 + 0.145 * Math.abs(Math.cos(i * 1.84));
    const span = (width + gap) / arc;
    if (start + span > to) break;
    const space = to - start - span;
    // 선반 각도가 커질수록 왼쪽으로 갑니다. 밑동만 빈 쪽으로 밀고 위쪽은 먼저 꽂은 책에 기댑니다.
    const lean = previousHeight && space > 1.25 && space < 2.15 ? -10 : 0;
    const contact = Math.min(previousHeight, height * Math.cos(lean * RAD));
    const shift = Math.max(0, contact * Math.tan(-lean * RAD) - gap) / arc;
    volume(batch, start + span * 0.5 + shift, y, i, width, height, lean);
    previousHeight = height;
    start += span + shift;
  }
};

/** 표지 사이로 보이는 종이 단면입니다. 얕게 패인 층마다 명암을 주고 표지에 가린 윗면과 아랫면은 비웁니다. */
const pageEdges = (width: number, height: number) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  const half = width / 2;
  const layers = [
    [0, 0.77],
    [0.09, 1],
    [0.23, 1],
    [0.25, 0.9],
    [0.29, 1],
    [0.54, 1],
    [0.58, 0.92],
    [0.63, 1],
    [0.78, 1],
    [0.81, 0.93],
    [0.84, 1],
    [0.94, 1],
    [1, 0.74],
  ];
  for (const [fraction, shade] of layers) {
    const offset = positions.length / 3;
    const inset = shade < 0.96 ? 0.002 : 0;
    for (const side of [-1, 1]) {
      positions.push(side * half, height * fraction, 0.201 - inset);
      normals.push(side * 0.09, 0, 1);
      shades.push(shade);
    }
    if (offset) indices.push(offset - 2, offset - 1, offset + 1, offset - 2, offset + 1, offset);
  }
  for (const side of [-1, 1]) {
    const offset = positions.length / 3;
    for (const [y, z] of [
      [0, 0.201],
      [0, -0.201],
      [height, -0.201],
      [height, 0.201],
    ]) {
      positions.push(half * side, y, z * side);
      normals.push(side, 0, 0);
      shades.push(0.93);
    }
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
  }
  return { positions, normals, indices, shades };
};

/** 속지 사이에서 나온 리본이 표지 끝을 넘어 접히도록 한 띠로 잇고 아래 끝은 제비꼬리로 자릅니다. */
const bookmark = () => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  for (const [drop, z, light] of [
    [0, 0.194, 0.75],
    [0, 0.239, 1.12],
    [0.009, 0.254, 1],
    [0.049, 0.26, 0.93],
    [0.19, 0.27, 1.04],
  ]) {
    const start = positions.length / 3;
    for (const side of [-1, 0, 1]) {
      const notch = drop === 0.19 && !side ? 0.026 : 0;
      positions.push(side * 0.032 + drop * 0.055, notch - drop, z + (side ? 0 : 0.003));
      normals.push(side * 0.1, z < 0.25 ? 1 : 0, z < 0.25 ? 0.1 : 1);
      shades.push(light * (side ? 0.91 : 1));
    }
    if (start)
      for (const i of [start, start + 1]) indices.push(i - 3, i, i + 1, i - 3, i + 1, i - 2);
  }
  return { positions, normals, indices, shades };
};

/** 펼쳐 보이는 윗표지에 돔과 같은 별과 금박 테두리를 찍습니다. */
const stampAtlas = (
  batch: ShapeBatch,
  pose: ReturnType<typeof bookPose>,
  yaw: number,
  w: number,
  h: number,
) => {
  const turn: Point = [-90, yaw, 0];
  const color = '#edbb6d';
  for (const side of [-1, 1]) {
    batch.add(print, { turn, at: pose.at(0, h, side * 0.19), scale: [w - 0.066, 0.006, 1], color });
    batch.add(print, {
      turn,
      at: pose.at(side * (w / 2 - 0.036), h, 0),
      scale: [0.006, 0.38, 1],
      color,
    });
  }
  batch.add(star, { turn, at: pose.at(0, h, 0), scale: [0.074, 0.113, 1], color });
  for (const side of [-1, 1])
    batch.add(star, { turn, at: pose.at(0.108 * side, h, 0), scale: [0.014, 0.024, 1], color });
};

/** 하단에는 책배가 보이는 가로 묶음과 책 사이에 끼운 천 책갈피를 둡니다. */
const atlases = (batch: ShapeBatch) => {
  let y = 1.551;
  for (let i = 0; i < 3; i++) {
    const angle = 112.65 + Math.sin(i * 2) * 0.37;
    const yaw = angle - 180 + (i - 1) * 5;
    const pose = bookPose(polar(5.416, angle, y), yaw);
    const { at, turn } = pose;
    const width = 0.652 - 0.039 * i;
    const h = 0.115 + 0.012 * i;
    const cover = box(width, 0.021, 0.45, 0.006);
    const color = BINDINGS[i * 2 + 1];
    batch.add(pageEdges(width - 0.041, h), { at: at(0, 0.02, 0), turn, color: '#f4d59c' });
    for (const offset of [0, h + 0.019]) batch.add(cover, { at: at(0, offset, 0), turn, color });
    if (i === 2) {
      stampAtlas(batch, pose, yaw, width, h + 0.041);
      batch.add(bookmark(), { at: at(0.13, 0.066, 0), turn, color: '#b93f28' });
    }
    y += h + 0.04;
  }
};

/** 지구본 양옆과 작은 화분 곁에 간격을 남겨 놓습니다. */
export const addShelfBooks = (batch: ShapeBatch) => {
  bookRow(batch, 1.551, 96.12, 108.52, 2);
  atlases(batch);
  bookRow(batch, 1.551, 116.8, 133.76, 8);
  bookRow(batch, 2.331, 96.12, 117.46, 13);
  bookRow(batch, 2.331, 126.63, 133.76, 25);
  bookRow(batch, 3.111, 96.12, 101.87, 30);
  bookRow(batch, 3.111, 110.74, 133.76, 31);
};
