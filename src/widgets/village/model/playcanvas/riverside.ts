import { Vec3 } from 'playcanvas';

import { pill, post, type ShapeBatch } from '@/entities/walker/model/playcanvas/shape-batch';
import { heightAt } from '@/widgets/village/model/village-ground';
import { type CATTAILS, scatter } from '@/widgets/village/model/village-rocks';

type Add = ShapeBatch['add'];
const STEM = post(0.011, 1, 6);
const SPIKE_LENGTH = 0.232;
const SPIKE = pill(0.041, SPIKE_LENGTH, 6);
const TIP = post(0.005, 0.065, 5);

/** 부들의 긴 잎입니다. 잎 끝으로 갈수록 폭이 좁아지며 바깥으로 휘어집니다. */
const LEAF = {
  positions: [
    -0.035, 0, 0, 0.035, 0, 0, -0.05, 0.47, 0.061, 0.05, 0.47, 0.061, -0.032, 0.87, 0.232, 0.032,
    0.87, 0.232, 0, 1, 0.416,
  ],
  normals: [
    -0.36, 0.31, -0.85, 0.36, 0.31, -0.85, -0.42, 0.55, -0.7, 0.42, 0.55, -0.7, -0.31, 0.78, -0.52,
    0.31, 0.78, -0.52, 0, 0.96, -0.28,
  ],
  shades: [0.56, 0.56, 0.84, 0.99, 1.02, 1.08, 1.18],
  indices: [
    0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 2, 1, 0, 2, 3, 1, 4, 3, 2, 4, 5, 3, 6, 5, 4,
  ],
};

/** 부들 한 포기입니다. 뿌리마다 지면을 짚고, 가는 꽃대와 이삭, 이삭 끝은 한 축을 따릅니다. */
export const addCattail = (add: Add, { x, z, angle, level, seed }: (typeof CATTAILS)[number]) => {
  const ground = heightAt(x, z);
  const base = ground - 0.022;
  const pitch = 3 + scatter(seed, 10) * 9;
  const rise = Math.max(0.58, level + 0.43 + scatter(seed, 7) * 0.4 - base);
  const tilt = (pitch * Math.PI) / 180;
  const length = rise / Math.cos(tilt);
  const turn = [pitch, (angle * 180) / Math.PI, 0] as const;
  const direction = new Vec3(
    Math.sin(angle) * Math.sin(tilt),
    Math.cos(tilt),
    Math.cos(angle) * Math.sin(tilt),
  );
  /** 뿌리에서 꽃대 방향으로 잰 거리만큼 나아갑니다. */
  const along = (t: number) =>
    [x + direction.x * t, base + direction.y * t, z + direction.z * t] as const;
  const size = 0.82 + scatter(seed, 11) * 0.26;
  add(STEM, {
    at: along(length / 2),
    scale: [1, length, 1],
    turn,
    finish: 'leaf',
    color: '#778d35',
  });
  add(SPIKE, {
    at: along(length),
    scale: size,
    turn,
    surface: 'grass',
    color: seed % 3 === 1 ? '#a65e31' : '#8d4c25',
  });
  add(TIP, { at: along(length + (SPIKE_LENGTH * size) / 2 + 0.022), turn, color: '#ae7739' });
  for (let j = 0; j < 4; j++) {
    const tall = rise * (0.5 + scatter(seed * 4 + j, 12) * 0.29);
    add(LEAF, {
      at: [x, base, z],
      turn: [j * 4, turn[1] + j * 95, 0],
      scale: [0.84, tall, 0.41 + 0.29 * scatter(seed, j)],
      finish: 'leaf',
      color: ['#659340', '#8cab39', '#6fa544', '#91ae40'][j],
    });
  }
};
