import { DESK_HEIGHT, SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { addVolume, bookPose, bookPrint } from '@/entities/walker/model/playcanvas/room-book';
import type { DeskBatch } from '@/entities/walker/model/playcanvas/room-parts';
import { addHangingPlant, addPlant } from '@/entities/walker/model/playcanvas/room-plant';
import { lathe, type Point, polar } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, extrude } from '@/entities/walker/model/playcanvas/shape-batch';

const oak = '#af6033',
  honey = '#d58445',
  edge = '#8d4627',
  gold = '#edab49';
/** 한 칸만 조금 빼서 위쪽에 든 색지와 속판이 보이게 합니다. 손잡이와 이름표는 앞판에 붙습니다. */
const drawers = (batch: DeskBatch) => {
  const { block, add } = batch;
  block([2.42, 0.605, -1.47], [1.88, 1.12, 0.74], edge, 0.035, true);
  for (const y of [0.065, 1.171])
    block([2.42, y, -1.43], [1.94, 0.118, 0.88], y > 1 ? honey : oak, 0.034, true);
  for (let i = 0; i < 3; i++) {
    const x = 1.825 + i * 0.595;
    for (let j = 0; j < 3; j++) {
      const y = 0.29 + 0.335 * j;
      const open = !i && j === 1;
      const z = open ? -0.892 : -1.053;
      if (open) {
        for (const sign of [-1, 1])
          block([x + sign * 0.253, y - 0.01, -1.017], [0.037, 0.245, 0.216], oak, 0.006, true);
        for (let k = 0; k < 4; k++)
          block(
            [x, y + 0.06 + k * 0.012, -0.955 - k * 0.036],
            [0.431, 0.19, 0.025],
            ['#f0b951', '#fbe2aa', '#74a396', '#d56c40'][k],
            0.006,
          );
      }
      block([x, y, z], [0.566, 0.311, 0.091], i === 1 ? '#b56332' : '#c5733c', 0.017, true);
      add(bookPrint, { at: [x, y + 0.062, z + 0.048], scale: [0.261, 0.115, 1], color: '#9d592c' });
      block([x, y + 0.071, z + 0.069], [0.251, 0.098, 0.022], gold, 0.007);
      add(bookPrint, { at: [x, y + 0.071, z + 0.082], scale: [0.198, 0.057, 1], color: '#ffe1a1' });
      add(ball(0.051, 6), { at: [x, y - 0.052, z + 0.071], color: gold });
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
  addHangingPlant(batch, [2.93, 2.179, -1.826], 180, true);
};
/** 3단 서랍, 안으로 한 단 들어간 가림판, 분할된 쿠션과 좌판입니다. */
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
      { at: [1.01, y - 0.038, 0.59], turn: [90, 0, 0], color: gold },
    );
  }
  const chairZ = -1.066;
  for (const x of [-0.32, 0.32])
    for (const z of [-0.26, 0.26])
      block([x, SEAT_HEIGHT / 2, chairZ + z], [0.082, SEAT_HEIGHT, 0.08], edge, 0.013, true);
  block([0, SEAT_HEIGHT - 0.069, chairZ], [0.872, 0.138, 0.746], '#556337', 0.068);
  block([0, 1.05, chairZ - 0.329], [0.993, 1.061, 0.304], '#425728', 0.143);
  for (const side of [-1, 0, 1]) {
    block(
      [side * 0.313, 1.214, chairZ - 0.25],
      [0.383, 0.764 - Math.abs(side) * 0.082, 0.314],
      side ? '#506233' : '#5b6b37',
      0.151,
    );
  }
  for (const x of [-0.437, 0.437])
    block([x, 0.634, chairZ], [0.107, 0.123, 0.63], '#516431', 0.053);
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
export const addOfficeFurniture = (batch: DeskBatch) => {
  drawers(batch);
  writingDesk(batch);
  gameTable(batch);
  addPlant(batch, [-3.68, 0, 0.815], 0.836, true);
};
