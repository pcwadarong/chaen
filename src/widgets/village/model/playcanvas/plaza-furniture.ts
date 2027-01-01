import {
  ball,
  box,
  cone,
  post,
  type ShapeBatch,
} from '@/entities/walker/model/playcanvas/shape-batch';
import { heightAt } from '@/widgets/village/model/village-ground';
import { SKETCH_TABLE } from '@/widgets/village/model/village-map';
import type { Spot } from '@/widgets/village/model/village-river';

type Add = ShapeBatch['add'];

/** 책상 한쪽의 찻잔과 받침에 쓸 둥근 단면입니다. */
const addTeacup = (add: Add, x: number, y: number, z: number) => {
  const white = '#fff0cc';
  add(cone(0.084, 0.11, 0.017, 18), { at: [x, y + 0.009, z], color: white });
  add(cone(0.051, 0.078, 0.105, 18), { at: [x, y + 0.068, z], color: '#568477' });
  add(post(0.081, 0.014, 18), { at: [x, y + 0.12, z], color: white });
  add(post(0.068, 0.006, 18), { at: [x, y + 0.126, z], color: '#763d23' });
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * Math.PI;
    add(post(0.011, 0.029, 6), {
      at: [x + 0.063 + 0.05 * Math.cos(a), y + 0.078 + 0.04 * Math.sin(a), z],
      turn: [0, 0, (a * 180) / Math.PI],
      color: '#568477',
    });
  }
};

/** 앉은 쪽으로 펼쳐 둔 작은 스케치북과 연필입니다. */
const addSketchbook = (add: Add, x: number, y: number, z: number) => {
  const angle = -24;
  const a = (angle * Math.PI) / 180;
  /** 책의 가운데 접힌 선을 기준으로 놓습니다. */
  const at = (u: number, h: number, v: number) =>
    [x + u * Math.cos(a) + v * Math.sin(a), y + h, z + v * Math.cos(a) - u * Math.sin(a)] as const;
  add(box(0.476, 0.021, 0.315, 0.009), { at: at(0, 0, 0), color: '#aa4e32', turn: [0, angle, 0] });
  for (const side of [-1, 1]) {
    add(box(0.219, 0.034, 0.292, 0.012), {
      at: at(side * 0.115, 0.02, 0),
      color: '#ffefc5',
      turn: [0, angle, 0],
    });
    add(box(0.214, 0.008, 0.29, 0.003), {
      at: at(side * 0.115, 0.052, 0),
      color: '#fff9df',
      turn: [0, angle, 0],
    });
  }
  // 色見本と、ページの間からのぞく栞です。
  ['#659f8d', '#e88a61', '#dfb448'].forEach((color, i) =>
    add(post(0.022, 0.003, 9), { at: at(0.061 + i * 0.052, 0.061, -0.08), color }),
  );
  add(box(0.022, 0.009, 0.095, 0.003), {
    at: at(0.049, 0.035, 0.15),
    finish: 'cloth',
    color: '#d15d48',
    turn: [0, angle, 0],
  });
  add(post(0.013, 0.26, 6), {
    at: at(-0.114, 0.074, 0),
    color: '#df9b38',
    turn: [90, angle + 28, 0],
  });
  add(cone(0.013, 0, 0.044, 6), {
    at: at(-0.043, 0.074, 0.134),
    surface: 'wood',
    finish: 'rawWood',
    color: '#b27144',
    turn: [90, angle + 28, 0],
  });
};

/** 벤치 곁 원탁입니다. 상판 아래에 나무 띠를 두르고 주철 다리의 위아래를 넓힙니다. */
export const addSketchTable = (add: Add) => {
  const { x, z, radius } = SKETCH_TABLE;
  const y = heightAt(x, z);
  const iron = '#375545';
  add(cone(0.29, 0.24, 0.094, 20), { at: [x, y + 0.045, z], finish: 'iron', color: iron });
  add(cone(0.167, 0.082, 0.17, 16), { at: [x, y + 0.174, z], finish: 'iron', color: iron });
  add(post(0.082, 0.39, 12), { at: [x, y + 0.431, z], finish: 'iron', color: iron });
  add(post(0.102, 0.033, 16), { at: [x, y + 0.276, z], finish: 'brass', color: '#e9b864' });
  add(cone(0.085, 0.25, 0.135, 16), { at: [x, y + 0.592, z], finish: 'iron', color: iron });
  add(post(radius - 0.04, 0.067, 32), { at: [x, y + 0.662, z], color: '#9f5e31', surface: 'wood' });
  add(cone(radius, radius - 0.012, 0.072, 32), {
    at: [x, y + 0.726, z],
    color: '#d9924b',
    surface: 'wood',
  });
  addSketchbook(add, x - 0.085, y + 0.762, z + 0.089);
  addTeacup(add, x + 0.237, y + 0.762, z - 0.116);
};

/** 12쪽 널을 검게 칠한 쇠띠로 조인 참나무 통입니다. 위에 흙이 닿는 높이를 돌려줍니다. */
export const addFlowerTub = (add: Add, { x, z }: Spot) => {
  const y = heightAt(x, z);
  add(cone(0.275, 0.31, 0.46, 12), { at: [x, y + 0.19, z], color: '#82512e', surface: 'wood' });
  const stave = box(0.163, 0.477, 0.055, 0.012);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    add(stave, {
      at: [x + 0.285 * Math.sin(a), y - 0.044, z + 0.285 * Math.cos(a)],
      turn: [4, 30 * i, 0],
      color: ['#ab6333', '#cf8844', '#bd773d'][i % 3],
      surface: 'wood',
    });
  }
  for (const up of [0.083, 0.352]) {
    const radius = 0.365 + (up - 0.35) * 0.073;
    add(post(radius, 0.051, 24), { at: [x, y + up, z], finish: 'iron', color: '#514d40' });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      add(ball(0.017, 3), {
        at: [x + radius * Math.sin(a), y + up, z + radius * Math.cos(a)],
        finish: 'brass',
        color: '#e3b569',
      });
    }
  }
  add(post(0.298, 0.052, 20), { at: [x, y + 0.367, z], surface: 'dirt', color: '#62472b' });
  return y + 0.393;
};
