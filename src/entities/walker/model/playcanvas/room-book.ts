import { BoxGeometry, Quat, Vec3 } from 'playcanvas';

import { type Point, starFace } from '@/entities/walker/model/playcanvas/room-shapes';
import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';

export const BINDINGS = [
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
export const bookPrint = {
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
    batch.add(bookPrint, { at: at(0, y, z), turn, color, scale: [width, height, 1] });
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

/** 세운 장정본에 표지와 속지를 끼우고 책등에 금박을 찍습니다. */
export const addVolume = (
  batch: ShapeBatch,
  pose: ReturnType<typeof bookPose>,
  index: number,
  w: number,
  h: number,
) => {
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
