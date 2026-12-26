import {
  archOutline,
  ball,
  box,
  cone,
  extrude,
  post,
  type ShapeBatch,
} from '@/widgets/village/model/playcanvas/shape-batch';
import { heightAt } from '@/widgets/village/model/village-ground';
import {
  type Tree,
  VILLAGE_LAMPS,
  VILLAGE_PLACES,
  VILLAGE_SIGNPOST,
  VILLAGE_TREES,
  type VillagePlaceId,
} from '@/widgets/village/model/village-map';

type Shape = Parameters<ShapeBatch['add']>[0];
type Placement = Parameters<ShapeBatch['add']>[1];
type Put = (shape: Shape, placement: Placement) => void;
/** `put`은 빛을 받는 벽과 지붕, `glow`는 스스로 빛나는 창에 씁니다. */
type Builder = (put: Put, glow: Put) => void;

const WALL = '#f3e9d8';
const STONE = '#d9d0c2';
const WOOD = '#a97b56';
const DARK_WOOD = '#7a563c';
/** 창의 색은 때마다 달라, 재질의 색에 곱할 흰색으로 둡니다. */
const LIT = '#ffffff';

/** 문에서 한 걸음 나온 섬돌입니다. */
const addStep = (put: Put, x: number, z: number, width: number) =>
  put(box(width, 0.16, 0.7), { at: [x, -0.02, z + 0.35], color: STONE, surface: 'stone' });

/** 틀을 두른 네모난 창입니다. */
const addWindow = (put: Put, glow: Put, x: number, y: number, z: number, width = 1) => {
  put(box(width + 0.2, 1.2, 0.12), { at: [x, y - 0.1, z], color: WOOD, surface: 'wood' });
  glow(box(width, 1, 0.12), { at: [x, y, z + 0.03], color: LIT });
  put(box(0.07, 1, 0.12), { at: [x, y, z + 0.05], color: WOOD, surface: 'wood' });
};

const buildGallery: Builder = (put, glow) => {
  put(box(12.6, 0.3, 7.8), { at: [0, -0.1, 0], color: STONE, surface: 'stone' });
  put(box(12, 5, 7.2), { color: '#f7f0e4', surface: 'plaster' });
  put(box(12.5, 0.4, 7.7), { at: [0, 5, 0], color: '#e6d8c1', surface: 'stone' });
  put(box(6.4, 0.9, 4), { at: [0, 5.4, 0], color: '#f7f0e4', surface: 'plaster' });
  put(
    extrude(
      [
        [-3.6, 0],
        [3.6, 0],
        [0, 1.1],
      ],
      4.6,
    ),
    { at: [0, 6.3, 0], color: '#c96f5a', surface: 'roof' },
  );
  [-3.7, 0, 3.7].forEach(x => {
    put(extrude(archOutline(2.7, 3.9), 0.2), {
      at: [x, 0.1, 3.62],
      color: '#e0cdb0',
      surface: 'stone',
    });
    glow(extrude(archOutline(2.1, 3.5), 0.2), { at: [x, 0.1, 3.68], color: LIT });
  });
  [-5.6, -1.85, 1.85, 5.6].forEach(x => {
    put(post(0.2, 4.2, 14), { at: [x, 2.2, 4], color: '#fffaf0', surface: 'plaster' });
    put(box(0.62, 0.22, 0.62), { at: [x, 4.25, 4], color: '#e6d8c1', surface: 'stone' });
  });
  put(box(12, 0.45, 1), { at: [0, 4.45, 3.9], color: '#e6d8c1', surface: 'stone' });
  addStep(put, 0, 4, 9);
};

const buildOffice: Builder = (put, glow) => {
  put(box(6, 3.1, 4.8), { color: WALL, surface: 'plaster' });
  put(
    extrude(
      [
        [-3.5, 0],
        [3.5, 0],
        [0, 2.4],
      ],
      5.5,
    ),
    { at: [0, 3, 0], color: '#5f8f86', surface: 'roof' },
  );
  put(box(0.7, 1.7, 0.7), { at: [1.9, 3.7, -1], color: '#c98a6d', surface: 'stone' });
  put(extrude(archOutline(1.3, 2.2), 0.16), {
    at: [0, 0.1, 2.42],
    color: DARK_WOOD,
    surface: 'wood',
  });
  put(ball(0.07, 6), { at: [0.4, 1.1, 2.54], color: '#f0cf7a' });
  addWindow(put, glow, -1.9, 1.2, 2.42);
  addWindow(put, glow, 1.9, 1.2, 2.42);
  glow(post(0.42, 0.14, 16), { at: [0, 4.1, 2.74], color: LIT, turn: [90, 0, 0] });
  addStep(put, 0, 2.4, 1.8);
};

const buildStudio: Builder = (put, glow) => {
  put(box(8, 3.2, 4.8), { color: '#e9c8a8', surface: 'plaster' });
  // 북쪽 빛을 받는 작업실의 톱니지붕입니다.
  [-2.67, 0, 2.67].forEach(x => {
    put(
      extrude(
        [
          [-1.34, 0],
          [1.34, 0],
          [1.34, 1.9],
        ],
        5,
      ),
      { at: [x, 3.2, 0], color: '#8a6fa0', surface: 'roof' },
    );
    glow(box(0.06, 1.2, 4), { at: [x + 1.35, 3.5, 0], color: LIT });
  });
  put(box(1.5, 2.3, 0.16), { at: [1.6, 0.05, 2.42], color: '#4f6f8f', surface: 'wood' });
  put(ball(0.07, 6), { at: [1.1, 1.15, 2.54], color: '#f0cf7a' });
  addWindow(put, glow, -1.7, 1.1, 2.42, 2.6);
  addStep(put, 1.6, 2.4, 2);
};

const buildBoard: Builder = put => {
  [-1.5, 1.5].forEach(x =>
    put(post(0.1, 2.6, 8), { at: [x, 1.3, 0], color: DARK_WOOD, surface: 'wood' }),
  );
  put(box(3.3, 1.5, 0.14), { at: [0, 0.8, 0], color: WOOD, surface: 'wood' });
  put(
    extrude(
      [
        [-2, 0],
        [2, 0],
        [0, 0.6],
      ],
      0.9,
    ),
    { at: [0, 2.45, 0], color: '#c96f5a', surface: 'roof' },
  );
  [
    [-1.1, 1.45, '#fff6d8'],
    [-0.35, 1.25, '#dff0e6'],
    [0.4, 1.5, '#fbdcd6'],
    [1.1, 1.2, '#dfe6f7'],
  ].forEach(([x, y, color], index) =>
    put(box(0.5, 0.6, 0.04), {
      at: [Number(x), Number(y), 0.09],
      color: String(color),
      turn: [0, 0, index % 2 ? 4 : -3],
    }),
  );
};

/** 아직 열지 않은 연구실입니다. 다른 건물보다 빛바랜 색으로 두어 닫힌 것이 보이게 합니다. */
const buildLab: Builder = put => {
  put(post(3, 1.6, 24), { at: [0, 0.8, 0], color: '#b9bec2', surface: 'plaster' });
  put(ball(2.9, 16), { at: [0, 1.6, 0], color: '#a5adb3', surface: 'plaster' });
  put(box(0.5, 0.7, 5.9), {
    at: [0, 1.6, 0],
    color: '#8f979e',
    surface: 'plaster',
    scale: [1, 4.3, 0.02],
  });
  put(extrude(archOutline(1.5, 2.2), 0.5), {
    at: [0, 0, 2.85],
    color: '#7f878e',
    surface: 'stone',
  });
  put(box(1.9, 0.16, 0.1), { at: [0, 1.1, 3.14], color: '#e3c16a', turn: [0, 0, 14] });
};

const BUILDERS: Record<VillagePlaceId, Builder> = {
  board: buildBoard,
  gallery: buildGallery,
  lab: buildLab,
  office: buildOffice,
  studio: buildStudio,
};

/** 길이 갈리는 곳의 이정표입니다. */
const addSignpost = (put: Put) => {
  put(post(0.1, 2.4, 8), { at: [0, 1.2, 0], color: DARK_WOOD, surface: 'wood' });
  put(ball(0.15, 8), { at: [0, 2.45, 0], color: '#f0cf7a' });
  const arrow = extrude(
    [
      [-0.55, 0],
      [0.45, 0],
      [0.75, 0.19],
      [0.45, 0.38],
      [-0.55, 0.38],
    ],
    0.1,
  );
  put(arrow, { at: [0.15, 1.9, 0], color: '#f5e3bf', surface: 'plaster', turn: [0, 35, 0] });
  put(arrow, { at: [-0.1, 1.45, 0], color: '#cfe3d4', surface: 'plaster', turn: [0, 200, 0] });
  put(arrow, { at: [0.05, 1, 0], color: '#f3cfc2', surface: 'plaster', turn: [0, 80, 0] });
};

const LEAVES = ['#7fae72', '#8fba78', '#74a37c', '#9cc07a'];

/** 둥근 잎 세 덩이를 얹은 나무입니다. */
const addTree = (put: Put, { scale }: Tree, index: number) => {
  const color = LEAVES[index % LEAVES.length];
  put(cone(0.24 * scale, 0.15 * scale, 1.7 * scale, 8), {
    at: [0, 0.75 * scale, 0],
    color: DARK_WOOD,
    surface: 'wood',
  });
  const turn = index * 1.9;
  const leaf = ball(1, 8);
  put(leaf, {
    at: [0, 2.2 * scale, 0],
    color,
    surface: 'grass',
    scale: [1.2 * scale, 1.05 * scale, 1.2 * scale],
  });
  put(leaf, {
    at: [Math.cos(turn) * 0.5 * scale, 2.95 * scale, Math.sin(turn) * 0.5 * scale],
    color,
    surface: 'grass',
    scale: 0.85 * scale,
  });
  put(leaf, {
    at: [-Math.cos(turn) * 0.4 * scale, 3.3 * scale, -Math.sin(turn) * 0.4 * scale],
    color,
    surface: 'grass',
    scale: 0.65 * scale,
  });
};

/** 길가의 등 하나입니다. */
const addLamp: Builder = (put, glow) => {
  put(post(0.06, 1.9, 8), { at: [0, 0.95, 0], color: '#5b5f66' });
  put(cone(0.26, 0.06, 0.16, 10), { at: [0, 2.24, 0], color: '#5b5f66' });
  glow(ball(0.17, 8), { at: [0, 2.03, 0], color: LIT });
};

/**
 * 임시 건물, 이정표, 등, 나무를 두 덩어리에 나눠 담습니다.
 *
 * @param solid 빛을 받는 덩어리입니다.
 * @param light 스스로 빛나는 덩어리입니다.
 */
export const addVillageBuildings = (solid: ShapeBatch, light: ShapeBatch) => {
  /** 그 자리의 땅을 원점으로 삼아 놓습니다. */
  const putAt =
    (batch: ShapeBatch, x: number, z: number): Put =>
    (shape, { at = [0, 0, 0], ...placement }) =>
      batch.add(shape, { ...placement, at: [at[0] + x, at[1] + heightAt(x, z), at[2] + z] });

  VILLAGE_PLACES.forEach(({ id, x, z }) => BUILDERS[id](putAt(solid, x, z), putAt(light, x, z)));
  addSignpost(putAt(solid, VILLAGE_SIGNPOST.x, VILLAGE_SIGNPOST.z));
  VILLAGE_LAMPS.forEach(({ x, z }) => addLamp(putAt(solid, x, z), putAt(light, x, z)));
  VILLAGE_TREES.forEach((tree, index) => addTree(putAt(solid, tree.x, tree.z), tree, index));
};
