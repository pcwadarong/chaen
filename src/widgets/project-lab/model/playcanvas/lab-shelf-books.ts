import {
  addVolume,
  BINDINGS,
  bookPose,
  bookPrint as print,
} from '@/entities/walker/model/playcanvas/room-book';
import { type Point, polar, RAD, starFace } from '@/entities/walker/model/playcanvas/room-shapes';
import { box, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

const star = starFace(true);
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
  addVolume(batch, pose, index, w, h);
};
/** 서로 높이와 두께가 다른 장정본을 곡면의 안쪽 폭에 맞게 정렬합니다. 끝의 한 권만 기대어 놓습니다. */
const bookRow = (
  batch: ShapeBatch,
  y: number,
  from: number,
  to: number,
  seed: number,
  movable?: ShapeBatch,
) => {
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
    volume(
      lean && movable ? movable : batch,
      start + span * 0.5 + shift,
      y,
      i,
      width,
      height,
      lean,
    );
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
      batch.add(bookmark(), { at: at(0.13, 0.066, 0), turn, color: '#b93f28', finish: 'cloth' });
    }
    y += h + 0.04;
  }
};

/** 지구본 양옆과 작은 화분 곁에 간격을 남겨 놓습니다. */
export const addShelfBooks = (batch: ShapeBatch, movable: ShapeBatch) => {
  bookRow(batch, 1.551, 96.12, 108.52, 2);
  atlases(batch);
  bookRow(batch, 1.551, 116.8, 133.76, 8, movable);
  bookRow(batch, 2.331, 96.12, 117.46, 13);
  bookRow(batch, 2.331, 126.63, 133.76, 25);
  bookRow(batch, 3.111, 96.12, 101.87, 30);
  bookRow(batch, 3.111, 110.74, 133.76, 31);
};
