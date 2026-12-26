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
  LAMP_HEIGHT,
  type Tree,
  VILLAGE_BOUNDS,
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

const WALL = '#fbeed3';
const STONE = '#dcccb0';
const WOOD = '#c98a4e';
const DARK_WOOD = '#8f5b37';
/** 창의 색은 때마다 달라, 재질의 색에 곱할 흰색으로 둡니다. */
const LIT = '#ffffff';

/** 문에서 한 걸음 나온 섬돌입니다. */
const addStep = (put: Put, x: number, z: number, width: number) =>
  put(box(width, 0.16, 0.7), { at: [x, -0.02, z + 0.35], color: STONE, surface: 'stone' });

type Outline = Parameters<typeof extrude>[0];

/** 기와를 얹은 지붕입니다. 앞뒤의 세모난 면에는 기와 대신 벽을 덧대, 지붕이 두툼한 처마처럼 보입니다. */
const addRoof = (
  put: Put,
  outline: Outline,
  depth: number,
  { at, color, wall }: { at: readonly [number, number, number]; color: string; wall: string },
) => {
  put(extrude(outline, depth, 0.1), { at, color, surface: 'roof' });
  // 가운데로 조금 줄인 세모입니다.
  const middle = [0, 1].map(
    axis => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length,
  );
  const shrink = 0.8;
  put(
    extrude(
      outline.map(
        ([x, y]) =>
          [middle[0] + (x - middle[0]) * shrink, middle[1] + (y - middle[1]) * shrink] as const,
      ),
      depth + 0.06,
    ),
    { at, color: wall, surface: 'plaster' },
  );
};

/** 틀을 두른 네모난 창입니다. */
const addWindow = (put: Put, glow: Put, x: number, y: number, z: number, width = 1) => {
  put(box(width + 0.2, 1.2, 0.12), { at: [x, y - 0.1, z], color: WOOD, surface: 'wood' });
  glow(box(width, 1, 0.12), { at: [x, y, z + 0.03], color: LIT });
  put(box(0.07, 1, 0.12), { at: [x, y, z + 0.05], color: WOOD, surface: 'wood' });
};

const buildGallery: Builder = (put, glow) => {
  put(box(12.6, 0.3, 7.8), { at: [0, -0.1, 0], color: STONE, surface: 'stone' });
  put(box(12, 5, 7.2), { color: '#fff3dc', surface: 'plaster' });
  put(box(12.5, 0.4, 7.7), { at: [0, 5, 0], color: '#ebd3a6', surface: 'stone' });
  put(box(6.4, 0.9, 4), { at: [0, 5.4, 0], color: '#fff3dc', surface: 'plaster' });
  addRoof(
    put,
    [
      [-3.6, 0],
      [3.6, 0],
      [0, 1.1],
    ],
    4.6,
    { at: [0, 6.3, 0], color: '#dd6248', wall: '#fff3dc' },
  );
  [-3.7, 0, 3.7].forEach(x => {
    put(extrude(archOutline(2.7, 3.9), 0.2), {
      at: [x, 0.1, 3.62],
      color: '#e2bf88',
      surface: 'stone',
    });
    glow(extrude(archOutline(2.1, 3.5), 0.2), { at: [x, 0.1, 3.68], color: LIT });
  });
  [-5.6, -1.85, 1.85, 5.6].forEach(x => {
    put(post(0.2, 4.2, 14), { at: [x, 2.2, 4], color: '#fffaf0', surface: 'plaster' });
    put(box(0.62, 0.22, 0.62), { at: [x, 4.25, 4], color: '#ebd3a6', surface: 'stone' });
  });
  put(box(12, 0.45, 1), { at: [0, 4.45, 3.9], color: '#ebd3a6', surface: 'stone' });
  addStep(put, 0, 4, 9);
};

const buildOffice: Builder = (put, glow) => {
  put(box(6, 3.1, 4.8), { color: WALL, surface: 'plaster' });
  addRoof(
    put,
    [
      [-3.5, 0],
      [3.5, 0],
      [0, 2.4],
    ],
    5.5,
    { at: [0, 3, 0], color: '#3f8f74', wall: WALL },
  );
  put(box(0.7, 1.7, 0.7), { at: [1.9, 3.7, -1], color: '#cf7d58', surface: 'stone' });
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
  put(box(8, 3.2, 4.8), { color: '#f6cf9f', surface: 'plaster' });
  // 북쪽 빛을 받는 작업실의 톱니지붕입니다.
  [-2.67, 0, 2.67].forEach(x => {
    addRoof(
      put,
      [
        [-1.34, 0],
        [1.34, 0],
        [1.34, 1.9],
      ],
      5,
      { at: [x, 3.2, 0], color: '#8a68b8', wall: '#f6cf9f' },
    );
    glow(box(0.06, 1.2, 4), { at: [x + 1.35, 3.5, 0], color: LIT });
  });
  put(box(1.5, 2.3, 0.16), { at: [1.6, 0.05, 2.42], color: '#3f7298', surface: 'wood' });
  put(ball(0.07, 6), { at: [1.1, 1.15, 2.54], color: '#f0cf7a' });
  addWindow(put, glow, -1.7, 1.1, 2.42, 2.6);
  addStep(put, 1.6, 2.4, 2);
};

const buildBoard: Builder = put => {
  [-1.5, 1.5].forEach(x =>
    put(post(0.1, 2.6, 12), { at: [x, 1.3, 0], color: DARK_WOOD, surface: 'wood' }),
  );
  put(box(3.3, 1.5, 0.14), { at: [0, 0.8, 0], color: WOOD, surface: 'wood' });
  addRoof(
    put,
    [
      [-2, 0],
      [2, 0],
      [0, 0.6],
    ],
    0.9,
    { at: [0, 2.45, 0], color: '#dd6248', wall: WOOD },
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
  put(post(0.1, 2.4, 12), { at: [0, 1.2, 0], color: DARK_WOOD, surface: 'wood' });
  put(ball(0.15, 12), { at: [0, 2.45, 0], color: '#f0cf7a' });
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
  put(arrow, { at: [0.15, 1.9, 0], color: '#f5e3bf', surface: 'wood', turn: [0, 35, 0] });
  put(arrow, { at: [-0.1, 1.45, 0], color: '#cfe3d4', surface: 'wood', turn: [0, 200, 0] });
  put(arrow, { at: [0.05, 1, 0], color: '#f3cfc2', surface: 'wood', turn: [0, 80, 0] });
};

/** 잎의 아래, 가운데, 위 색입니다. 위로 갈수록 볕을 받아 밝습니다. */
const LEAVES = [
  ['#4f9148', '#68ab50', '#86c25c'],
  ['#5f9a3f', '#7db64a', '#9ccb5c'],
  ['#3f8558', '#549d63', '#70b572'],
  ['#74a03e', '#93ba4c', '#b0cd64'],
] as const;

/** 잎 덩이입니다. 가지에서 벗어난 거리와 높이, 크기, 색의 차례입니다. */
const PUFFS = [
  { away: 0.62, height: 2.05, size: 0.72, tint: 0, turn: 0 },
  { away: 0.62, height: 1.98, size: 0.68, tint: 0, turn: 2.1 },
  { away: 0.6, height: 2.1, size: 0.7, tint: 0, turn: 4.2 },
  { away: 0.1, height: 2.55, size: 0.98, tint: 1, turn: 1 },
  { away: 0.5, height: 2.85, size: 0.62, tint: 1, turn: 5.2 },
  { away: 0.32, height: 3.2, size: 0.62, tint: 2, turn: 2.6 },
] as const;

/** 매끈하고 둥근 잎 덩이를 뭉친 나무입니다. */
const addTree = (put: Put, { scale, x, z }: Tree, index: number) => {
  const colors = LEAVES[index % LEAVES.length];
  put(cone(0.27 * scale, 0.16 * scale, 1.8 * scale, 12), {
    at: [0, 0.8 * scale, 0],
    color: DARK_WOOD,
    surface: 'wood',
  });
  // 걸어서 다가갈 수 없는 둘레의 나무는 덜 둥글어도 티가 나지 않습니다.
  const isFar = Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) > VILLAGE_BOUNDS.radius + 1;
  const puff = ball(1, isFar ? 7 : 11);
  PUFFS.forEach(({ away, height, size, tint, turn }) => {
    const angle = turn + index * 1.9;
    put(puff, {
      at: [Math.cos(angle) * away * scale, height * scale, Math.sin(angle) * away * scale],
      color: colors[tint],
      surface: 'plaster',
      scale: [size * scale, size * 0.9 * scale, size * scale],
    });
  });
};

/** 길가의 등 하나입니다. */
const addLamp: Builder = (put, glow) => {
  put(post(0.06, 1.9, 8), { at: [0, 0.95, 0], color: '#4d5560' });
  put(cone(0.26, 0.06, 0.16, 10), { at: [0, 2.24, 0], color: '#4d5560' });
  glow(ball(0.17, 12), { at: [0, LAMP_HEIGHT, 0], color: LIT });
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
