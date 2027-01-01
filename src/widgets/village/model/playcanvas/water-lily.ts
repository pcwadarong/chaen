import type { ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { POLLEN } from '@/widgets/village/model/playcanvas/roadside';
import { findRiver, type Spot } from '@/widgets/village/model/village-river';
import { besideRiver, type RIVERSIDE, scatter } from '@/widgets/village/model/village-rocks';

type Add = ShapeBatch['add'];

/** 물에 닿은 잎 한 장입니다. +Z 쪽을 조금 열고, 잎맥 사이로 가장자리가 살짝 솟게 합니다.
 * 바깥 테두리는 수면 아래까지 이어서 낮은 시점에서도 물 위에 뜬 틈이 생기지 않게 합니다. */
const createPad = () => {
  const positions = [0, 0.011, 0.135];
  const normals = [0, 1, 0];
  const shades = [0.62];
  const indices: number[] = [];
  const gap = 0.198;
  const veins = 9;
  for (let i = 0; i <= veins * 4; i++) {
    const t = (Math.floor(i / 4) + [0, 0.1, 0.5, 0.9][i % 4]) / veins;
    const angle = gap + t * (2 * Math.PI - 2 * gap);
    const x = Math.sin(angle),
      z = Math.cos(angle);
    const ridge = i % 4 === 0;
    const edge = Math.min(i, veins * 4 - i);
    const rim =
      0.97 +
      0.018 * Math.sin(angle * 3) +
      0.011 * Math.cos(angle * 5) -
      (ridge ? 0.009 : 0) -
      (edge === 0 ? 0.137 : edge === 1 ? 0.047 : 0);
    const wave = 0.006 * Math.sin(angle * 3 + 0.4) + 0.003 * Math.cos(angle * 5);
    const y = 0.021 + wave - (ridge ? 0.002 : 0);
    const a = positions.length / 3;
    positions.push(
      x * (edge === 0 ? 0.29 : 0.49),
      0.012 + wave * 0.3,
      z * 0.49,
      x * rim,
      y,
      z * rim,
      x * rim,
      -0.012,
      z * rim,
    );
    normals.push(-x * 0.016, 1, -z * 0.016, -x * 0.045, 1, -z * 0.045, x, 0.18, z);
    shades.push(ridge ? 1.01 : 0.905, 1.015 + wave * 6 + (ridge ? 0.052 : 0), 0.56);
    if (i === 0) continue;
    // 중심에서 잎맥까지, 잎맥에서 테두리까지, 테두리에서 물 아래까지 잇습니다.
    indices.push(0, a - 3, a);
    indices.push(a - 3, a - 2, a + 1, a - 3, a + 1, a);
    indices.push(a - 2, a - 1, a + 2, a - 2, a + 2, a + 1);
  }
  // 갈라진 양쪽 단면도 수면에 닿습니다.
  const bottom = positions.length / 3;
  positions.push(0, -0.012, 0.135);
  normals.push(0, 0, 1);
  shades.push(0.54);
  const last = bottom - 3;
  indices.push(0, bottom, 1, 1, bottom, 3, 1, 3, 2);
  indices.push(0, last, bottom, last, last + 2, bottom, last, last + 1, last + 2);
  return { positions, normals, shades, indices };
};

export const LILY_PAD = createPad();

/** 가운데가 오목하고 끝이 가늘게 올라가는 꽃잎입니다. 바깥에서도 안쪽에서도 보이게 양면을 그립니다. */
const createPetal = () => {
  const positions = [0, 0, 0];
  const normals = [0, 1, 0];
  const shades = [0.69];
  const front = [0, 1, 2, 0, 2, 3];
  for (const [length, width, rise] of [
    [0.29, 0.22, 0.024],
    [0.59, 0.32, 0.086],
    [0.82, 0.206, 0.178],
  ]) {
    const start = positions.length / 3;
    for (const side of [-1, 0, 1]) {
      positions.push(width * side, rise + Math.abs(side) * width * 0.29, length);
      normals.push(-side * 0.25, 1, 0.22 - length * 0.34);
      shades.push(0.78 + length * 0.35 + Math.abs(side) * 0.072);
    }
    if (start > 1)
      for (const left of [start, start + 1])
        front.push(left - 3, left, left + 1, left - 3, left + 1, left - 2);
  }
  const tip = positions.length / 3;
  positions.push(0, 0.295, 1);
  normals.push(0, 1, -0.18);
  shades.push(1.14);
  front.push(tip - 3, tip, tip - 2, tip - 2, tip, tip - 1);
  return { positions, normals, shades, indices: [...front, ...front.slice().reverse()] };
};

export const LILY_PETAL = createPetal();

const WHORLS = [
  { count: 8, length: 0.163, pitch: -5, color: '#f68faa' },
  { count: 7, length: 0.141, pitch: -18, color: '#ffb7c8' },
  { count: 6, length: 0.108, pitch: -32, color: '#ffcfda' },
];

/** 바깥 꽃잎은 넓게 펼치고 안쪽으로 갈수록 엇갈려 세워 노란 꽃술을 감쌉니다. */
const addFlower = (add: Add, { x, z }: Spot, level: number, seed: number) => {
  const y = level + 0.018;
  WHORLS.forEach(({ count, length, pitch, color }, layer) => {
    for (let i = 0; i < count; i++) {
      const angle = seed * 23 + layer * 22 + (i * 360) / count;
      const size = length * (0.96 + scatter(seed, i) * 0.08);
      const offset = layer * 0.009;
      const rad = (angle * Math.PI) / 180;
      add(LILY_PETAL, {
        at: [x + offset * Math.sin(rad), y + layer * 0.007, z + offset * Math.cos(rad)],
        scale: size,
        color,
        turn: [pitch + scatter(i, seed) * 6 - 3, angle, 0],
      });
    }
  });
  add(POLLEN, { at: [x, y + 0.023, z], scale: [0.027, 0.035, 0.027], color: '#ffb52e' });
  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    add(POLLEN, {
      at: [x + Math.sin(angle) * 0.02, y + 0.041, z + Math.cos(angle) * 0.02],
      scale: [0.011, 0.017, 0.011],
      color: '#ffe27a',
    });
  }
};

/** 두 잎의 자리는 그대로 두고 잎마다 갈라진 방향을 달리합니다. 작은 잎은 하류의 수위에 맞춥니다. */
export const addWaterLilies = (add: Add, point: (typeof RIVERSIDE)[number], side: number) => {
  const { index, level, flow } = point;
  const pad = besideRiver(point, side * (0.7 + scatter(index, 15) * 0.52));
  const small = { x: pad.x + flow.x * 0.46, z: pad.z + flow.z * 0.46 };
  add(LILY_PAD, {
    at: [pad.x, level, pad.z],
    scale: [0.31, 1, 0.27],
    turn: [0, scatter(index, 25) * 360, 0],
    surface: 'grass',
    finish: 'leaf',
    color: '#80b849',
  });
  add(LILY_PAD, {
    at: [small.x, findRiver(small).level, small.z],
    scale: [0.17, 0.86, 0.15],
    turn: [0, scatter(index, 25) * 360 + 95 + scatter(index, 26) * 105, 0],
    surface: 'grass',
    finish: 'leaf',
    color: '#a6c955',
  });
  if (index % 2) addFlower(add, pad, level, index);
};
