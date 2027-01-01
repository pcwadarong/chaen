import { Quat } from 'playcanvas';

import {
  archOutline,
  ball,
  box,
  cone,
  createShapeData,
  extrude,
  post,
  type ShapeBatch,
} from '@/entities/walker/model/playcanvas/shape-batch';
import { CLOSE_CROWN, DISTANT_CROWN } from '@/widgets/village/model/playcanvas/tree-crown';
import { heightAt } from '@/widgets/village/model/village-ground';
import { placeLeaves } from '@/widgets/village/model/village-leaves';
import {
  fromPlace,
  GUIDE_SIGN,
  LAMP_HEIGHT,
  type Tree,
  VILLAGE_BOUNDS,
  VILLAGE_LAMPS,
  VILLAGE_PLACES,
  VILLAGE_SIGNPOST,
  VILLAGE_TREES,
  type VillagePlaceId,
} from '@/widgets/village/model/village-map';
import type { VillageSeason } from '@/widgets/village/model/village-season';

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

const buildGallery: Builder = put => {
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
    // 가로수길에서 보이는 원경입니다. 실제 문과 창처럼 그늘을 받아 외관이 바뀔 때 번쩍이지 않습니다.
    put(extrude(archOutline(2.1, 3.5), 0.2), {
      at: [x, 0.1, 3.68],
      color: DARK_WOOD,
      surface: 'wood',
    });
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
  put(ball(0.07, 6), { at: [0.4, 1.1, 2.54], finish: 'brass', color: '#f0cf7a' });
  addWindow(put, glow, -1.9, 1.2, 2.42);
  addWindow(put, glow, 1.9, 1.2, 2.42);
  glow(post(0.42, 0.14, 16), { at: [0, 4.1, 2.74], color: LIT, turn: [90, 0, 0] });
  addStep(put, 0, 2.4, 1.8);
};

/** 모델을 받지 못해도 돔과 오른쪽 출입문으로 연구실을 찾을 수 있게 합니다. */
const buildLab: Builder = (put, glow) => {
  put(post(2.1, 4.1, 24), { at: [-1, 2.05, 0], color: WALL, surface: 'plaster' });
  put(ball(2.1, 16), { at: [-1, 4.1, 0], color: '#71978f' });
  put(post(0.42, 2.2, 16), { at: [-2.3, 5.65, 1.48], turn: [35, 0, 40], color: WALL });
  put(box(3.7, 2.8, 4.6), { at: [1.86, 0, 0], color: WALL, surface: 'plaster' });
  put(box(3.95, 0.24, 4.91), { at: [1.86, 2.8, 0], color: '#527e79' });
  put(extrude(archOutline(1.45, 2.29), 0.18), {
    at: [1.68, 0, 2.32],
    color: '#32665c',
    surface: 'wood',
  });
  for (const x of [0.61, 2.75]) glow(ball(0.17), { at: [x, 1.9, 2.41], color: LIT });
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

/** 아틀리에의 미닫이문과 경사진 지붕만 남긴 대체 외관입니다. */
const buildAtelier: Builder = (put, glow) => {
  put(
    extrude(
      [
        [-3, 0],
        [3, 0],
        [3, 5.3],
        [-3, 3],
      ],
      6,
    ),
    { color: WALL, surface: 'plaster' },
  );
  put(
    extrude(
      [
        [-3.25, 2.86],
        [3.25, 5.35],
        [3.25, 5.64],
        [-3.25, 3.15],
      ],
      6.5,
    ),
    { color: '#cf6033', surface: 'roof' },
  );
  put(box(1.7, 2.4, 0.12), { at: [-0.9, 0, 3], color: '#bb5530', surface: 'wood' });
  addWindow(put, glow, 1.46, 2.05, 3, 2.25);
};

const BUILDERS: Record<VillagePlaceId, Builder> = {
  board: buildBoard,
  gallery: buildGallery,
  lab: buildLab,
  office: buildOffice,
  studio: buildAtelier,
};

/** 이정표와 같은 목재로 만든 어귀의 안내판입니다. 둥근 테두리와 네 나사를 한 번에 묶습니다. */
const addGuideSign = (put: Put) => {
  const brass = { color: '#e9ab48', finish: 'brass' } as const;
  const wood = { color: WOOD, surface: 'wood' } as const;
  /** 네 모서리마다 사분원을 세 구간으로 나눠 앞판과 틀의 곡률을 맞춥니다. */
  const plaque = (width: number, height: number, radius: number, depth: number) => {
    const outline: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= 3; j++) {
        const angle = ((i + j / 3) * Math.PI) / 2;
        outline.push([
          (i === 0 || i === 3 ? 1 : -1) * (width / 2 - radius) + radius * Math.cos(angle),
          (i < 2 ? 1 : -1) * (height / 2 - radius) + radius * Math.sin(angle),
        ]);
      }
    }
    return extrude(outline, depth);
  };
  /** 발자국은 앞면에 인쇄하므로 옆면과 나무에 묻히는 뒷면을 만들지 않습니다. */
  const printFace = (width: number, height: number): Shape => {
    const outline = archOutline(width, height);
    return {
      positions: outline.flatMap(([x, y]) => [x, y, 0]),
      normals: outline.flatMap(() => [0, 0, 1]),
      indices: outline.slice(2).flatMap((_, i) => [0, i + 1, i + 2]),
    };
  };
  put(box(0.2, 0.52, 0.13, 0.018), { at: [0, -0.12, 0], ...wood });
  put(plaque(GUIDE_SIGN.halfX * 2, 0.59, 0.14, 0.15), { at: [0, 0.6, 0], ...wood });
  put(plaque(0.77, 0.46, 0.09, 0.026), { at: [0, 0.6, 0.078], color: '#ffe5ae' });
  put(post(0.063, 0.04), { at: [0, 0.907, 0], ...brass });
  put(ball(0.071, 7), { at: [0, 0.971, 0], ...brass });
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      put(ball(0.025, 4), {
        at: [side * 0.322, 0.6 + end * 0.169, 0.091],
        scale: [1, 1, 0.6],
        ...brass,
      });
    // 신발의 앞코와 굽 사이로 바탕이 보이도록 따로 찍습니다.
    const print = { color: '#254c33', turn: [0, 0, -18] } as const;
    put(printFace(0.119, 0.172), {
      ...print,
      at: [side * 0.098, 0.58 + side * 0.05, 0.095],
    });
    put(printFace(0.104, 0.085), {
      ...print,
      turn: [0, 0, 162],
      at: [side * 0.098 - 0.008, 0.555 + side * 0.05, 0.095],
    });
  }
};

/** 길이 갈리는 곳의 이정표입니다. */
const addSignpost = (put: Put) => {
  const brass = '#d99742';
  put(post(0.1, 2.4, 12), { at: [0, 1.2, 0], color: DARK_WOOD, surface: 'wood' });
  put(cone(0.19, 0.14, 0.32, 10), { at: [0, 0.13, 0], color: WOOD, surface: 'wood' });
  put(post(0.16, 0.06, 12), { at: [0, 0.28, 0], finish: 'brass', color: brass });
  put(post(0.13, 0.07, 12), { at: [0, 2.34, 0], finish: 'brass', color: brass });
  put(ball(0.15, 12), { at: [0, 2.45, 0], finish: 'brass', color: '#f0cf7a' });
  // 기둥 앞에 붙인 판입니다. 광장에서도 그림이 보이도록 맨 아래 판은 살짝 돌려 둡니다.
  const boards = [
    { x: 0.15, y: 2.09, yaw: 22, color: '#f5e3bf', icon: 'frame' },
    { x: -0.1, y: 1.64, yaw: 5, color: '#cfe3d4', icon: 'letter' },
    { x: 0.05, y: 1.19, yaw: 37, color: '#f3cfc2', icon: 'star' },
  ];
  for (const { x, y, yaw, color, icon } of boards) {
    const angle = (yaw * Math.PI) / 180;
    const direction = icon === 'letter' ? -1 : 1;
    /** 화살촉을 향하는 축과 판에서 튀어나온 깊이를 기둥 기준 좌표로 바꿉니다. */
    const place = (
      shape: Shape,
      u: number,
      v: number,
      depth: number,
      tint: string,
      material?: 'wood' | 'brass',
    ) => {
      const across = x + u * direction;
      put(shape, {
        at: [
          across * Math.cos(angle) + depth * Math.sin(angle),
          y + v,
          depth * Math.cos(angle) - across * Math.sin(angle),
        ],
        turn: [0, yaw + (direction < 0 ? 180 : 0), 0],
        color: tint,
        surface: material === 'wood' ? material : undefined,
        finish: material === 'brass' ? material : undefined,
      });
    };
    /** 바탕 나무와 색을 칠한 안쪽 판이 같은 폭의 테두리를 남기도록 깎습니다. */
    const arrow = (inset: number, depth: number) => {
      const half = 0.2 - inset;
      const end = -0.56 + inset;
      const neck = 0.46 - inset * 0.35;
      return extrude(
        [
          [end, -half],
          [neck, -half],
          [0.76 - inset * 1.8, 0],
          [neck, half],
          [end, half],
        ],
        depth,
        0.018,
      );
    };
    place(arrow(0, 0.1), 0, 0, 0.14, WOOD, 'wood');
    place(arrow(0.035, 0.04), 0, 0, 0.196, color, 'wood');
    for (const end of [-0.425, 0.39]) place(ball(0.036, 5), end, 0, 0.219, brass, 'brass');

    if (icon === 'frame') {
      const hill: Outline = [
        [-0.16, 0],
        [0.12, 0],
        [-0.04, 0.13],
      ];
      place(box(0.39, 0.25, 0.025, 0.01), 0, -0.125, 0.225, DARK_WOOD);
      place(box(0.32, 0.18, 0.012), 0, -0.09, 0.24, '#ffeecb');
      place(extrude(hill, 0.012), 0, -0.09, 0.25, '#5a7942');
      place(ball(0.043, 6), 0.09, 0.03, 0.246, '#df7937');
    } else if (icon === 'letter') {
      const flap: Outline = [
        [-0.16, 0.09],
        [0, -0.025],
        [0.16, 0.09],
      ];
      place(box(0.38, 0.24, 0.024, 0.009), 0, -0.12, 0.225, '#42624a');
      place(extrude(flap, 0.016), 0, 0, 0.24, '#fff1ce');
      place(ball(0.04, 5), 0, -0.025, 0.25, '#c75734');
    } else {
      /** 반짝이는 별의 가로와 세로 빛줄기를 두 겹으로 새깁니다. */
      const ray = (width: number, height: number, depth: number) =>
        extrude(
          [
            [-width, 0],
            [0, -height],
            [width, 0],
            [0, height],
          ],
          depth,
        );
      place(ray(0.18, 0.05, 0.02), 0, 0, 0.222, '#794734');
      place(ray(0.065, 0.145, 0.025), 0, 0, 0.224, '#794734');
      place(ball(0.042, 6), 0, 0, 0.24, '#ffca53');
    }
  }
};

/** 잎의 아래, 가운데, 위 색입니다. 위로 갈수록 볕을 받아 밝습니다. */
const LEAVES = {
  spring: [
    ['#df849c', '#fbafc4', '#ffd7df'],
    ['#72a74b', '#95c657', '#b7dc71'],
    ['#eb99ab', '#ffbfd0', '#ffe6df'],
    ['#598e49', '#73af50', '#a3ce65'],
  ],
  summer: [
    ['#397546', '#478942', '#69a844'],
    ['#558238', '#70a13c', '#8cba47'],
    ['#30715a', '#43894f', '#6ab359'],
    ['#568d40', '#78ae41', '#96c253'],
  ],
  autumn: [
    ['#b63825', '#e05623', '#fd8730'],
    ['#c9751d', '#eba327', '#ffc841'],
    ['#ac3433', '#d94b32', '#f47b37'],
    ['#93712b', '#c08823', '#f9ad32'],
  ],
  winter: [
    ['#739b9b', '#c2d9e6', '#e1eff8'],
    ['#648e90', '#abcad9', '#d9e9f4'],
    ['#87a3b6', '#c2d6ee', '#e5f2ff'],
    ['#427469', '#8aafb7', '#d1e3eb'],
  ],
} as const;

/** 땅에 닿는 곳에서 뿌리 다섯 갈래가 퍼지고, 올라갈수록 매끈해지는 줄기입니다. */
const createTrunk = () => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const wrap: number[] = [];
  const shades: number[] = [];
  // 높이, 반경, 뿌리가 뻗은 길이, 중심 이동, 표면의 경사, 밝기 순입니다.
  const rings = [
    [-0.11, 0.267, 0.129, 0, 0.28, 0.77],
    [0.035, 0.244, 0.121, 0, 0.43, 0.93],
    [0.165, 0.211, 0.064, 0.012, 0.26, 1.08],
    [0.39, 0.194, 0.018, 0.021, 0.09, 1.13],
    [0.94, 0.177, 0, -0.025, 0.03, 1.08],
    [1.32, 0.164, 0, -0.004, 0.03, 1],
    [2.12, 0.115, 0, 0.015, 0, 0.78],
  ];
  const sides = 15;
  rings.forEach(([height, radius, spread, shift, slope, shade], row) => {
    for (let i = 0; i <= sides; i += 1) {
      const angle = (i / sides) * 2 * Math.PI;
      const root = i % 3 === 0 ? 1 : 0;
      const extent = radius + spread * root;
      const s = Math.sin(angle);
      const c = Math.cos(angle);
      positions.push(extent * s + shift, height, extent * c);
      normals.push(s, slope * (0.65 + root), c);
      shades.push(shade + (root - 0.5) * spread);
      wrap.push((i / sides) * 1.26, height);
      if (!row || i === 0) continue;
      const b = row * (sides + 1) + i;
      const a = b - sides - 1;
      indices.push(a - 1, a, b, a - 1, b, b - 1);
    }
  });
  return { positions, normals, indices, wrap, shades };
};

const TRUNK = createTrunk();
const DISTANT_TRUNK = cone(0.25, 0.138, 2.2, 10);
/** 한 번 만든 가지를 잎 덩이까지 늘려 줄기와 함께 정적 메시에 합칩니다. */
const BRANCH = cone(0.117, 0.063, 1, 7);

/** 아래쪽 잎 덩이마다 굵은 가지를 하나씩 뻗고, 줄기는 뿌리 쪽으로 넓어집니다. */
const addTree = (put: Put, { scale, x, z }: Tree, index: number, season: VillageSeason) => {
  const palette = LEAVES[season];
  const colors = palette[index % palette.length];
  const isFar = Math.hypot(x - VILLAGE_BOUNDS.x, z - VILLAGE_BOUNDS.z) > VILLAGE_BOUNDS.radius;
  put(isFar ? DISTANT_TRUNK : TRUNK, {
    at: [0, isFar ? 1.02 * scale : 0, 0],
    turn: [0, index * 137, 0],
    color: DARK_WOOD,
    surface: 'wood',
    finish: 'rawWood',
    scale,
  });
  placeLeaves({ scale }, index).forEach(({ at, halfHeight, radius, tint }, group) => {
    if (tint === 0) {
      const [dx, dy, dz] = at;
      const rise = dy - scale * 0.89;
      const angle = (Math.atan2(dx, dz) * 180) / Math.PI;
      const tilt = (Math.atan2(Math.hypot(dx, dz), rise) * 180) / Math.PI;
      put(BRANCH, {
        at: [dx / 2, dy - rise / 2, dz / 2],
        color: DARK_WOOD,
        scale: [scale, Math.hypot(dx, rise, dz), scale],
        surface: 'wood',
        finish: 'rawWood',
        turn: [tilt, angle, 0],
      });
    }
    put(isFar ? DISTANT_CROWN : CLOSE_CROWN, {
      at,
      color: colors[tint],
      surface: 'grass',
      turn: [0, index * 53 + group * 137, 0],
      scale: [radius, halfHeight, radius],
    });
  });
};

/** 길가의 육각등입니다. 유리 한가운데가 주변을 비추는 광원의 높이와 일치합니다. */
const addLamp: Builder = (put, glow) => {
  const iron = { color: '#433e38', finish: 'iron' } as const;
  const bronze = { color: '#9a6a3d', finish: 'brass' } as const;
  const stem = LAMP_HEIGHT - 0.21;
  put(post(0.15, 0.1), { at: [0, 0.02, 0], ...iron });
  put(cone(0.122, 0.078, 0.29), { at: [0, 0.21, 0], ...iron });
  put(post(0.084, 0.036), { at: [0, 0.36, 0], ...bronze });
  put(cone(0.067, 0.049, stem), { at: [0, stem / 2, 0], ...iron });
  put(cone(0.05, 0.18, 0.1, 6), { at: [0, stem, 0], ...iron });
  put(post(0.19, 0.032, 6), { at: [0, stem + 0.05, 0], ...bronze });

  glow(cone(0.151, 0.217, 0.32, 6), { at: [0, LAMP_HEIGHT, 0], color: '#fff2c2' });
  const rib = post(0.016, 0.34, 6);
  for (let turn = 0; turn < 360; turn += 60) {
    const angle = (turn * Math.PI) / 180;
    put(rib, {
      at: [0.184 * Math.sin(angle), LAMP_HEIGHT, 0.184 * Math.cos(angle)],
      ...iron,
      turn: [11.65, turn, 0],
    });
  }
  put(post(0.279, 0.036, 6), { at: [0, LAMP_HEIGHT + 0.17, 0], ...iron });
  put(cone(0.277, 0.052, 0.144, 6), {
    at: [0, LAMP_HEIGHT + 0.26, 0],
    finish: 'iron',
    color: '#524740',
  });
  put(ball(0.049, 5), { at: [0, LAMP_HEIGHT + 0.35, 0], ...bronze });
};

/**
 * 이정표, 등, 나무는 함께 담고 외관이 도착하면 걷어낼 임시 건물만 따로 담습니다.
 *
 * @param solid 빛을 받는 덩어리입니다.
 * @param light 스스로 빛나는 덩어리입니다.
 * @param season 나무의 잎에 입힐 계절입니다.
 * @param windowColor 시간대별 창의 색입니다. 가로등은 계단 등처럼 항상 따뜻한 빛입니다.
 */
export const addVillageBuildings = (
  solid: Pick<ShapeBatch, 'add'>,
  light: Pick<ShapeBatch, 'add'>,
  windowColor: string,
  season: VillageSeason,
) => {
  /** 그 자리의 땅을 원점으로 삼아 놓습니다. */
  const putAt = (
    batch: Pick<ShapeBatch, 'add'>,
    x: number,
    z: number,
    factor = 1,
    turn = 0,
  ): Put => {
    const floor = heightAt(x, z);
    const rotation = turn ? new Quat().setFromEulerAngles(0, turn, 0) : null;
    return (shape, { at = [0, 0, 0], scale = 1, ...placement }) => {
      const position = fromPlace({ x, z, turn }, { x: at[0] * factor, z: at[2] * factor });
      if (rotation) {
        // 망원경처럼 이미 기울어진 부품도 건물 전체와 함께 돌립니다.
        const local = new Quat().setFromEulerAngles(...(placement.turn ?? ([0, 0, 0] as const)));
        const angles = local.mul2(rotation, local).getEulerAngles();
        placement.turn = [angles.x, angles.y, angles.z];
      }
      batch.add(shape, {
        ...placement,
        at: [position.x, at[1] * factor + floor, position.z],
        scale:
          typeof scale === 'number'
            ? scale * factor
            : [scale[0] * factor, scale[1] * factor, scale[2] * factor],
      });
    };
  };

  addGuideSign(putAt(solid, GUIDE_SIGN.x, GUIDE_SIGN.z, 1, GUIDE_SIGN.turn));
  addSignpost(putAt(solid, VILLAGE_SIGNPOST.x, VILLAGE_SIGNPOST.z));
  VILLAGE_LAMPS.forEach(({ x, z }) => addLamp(putAt(solid, x, z), putAt(light, x, z)));
  VILLAGE_TREES.forEach((tree, index) =>
    addTree(putAt(solid, tree.x, tree.z), tree, index, season),
  );

  return VILLAGE_PLACES.map(({ id, x, z, scale, turn }) => {
    const walls = createShapeData();
    const windows = createShapeData();
    const glow = putAt(windows, x, z, scale, turn);
    BUILDERS[id](putAt(walls, x, z, scale, turn), (shape, placement) =>
      glow(shape, { ...placement, color: windowColor }),
    );
    return { id, solid: walls.pack(), light: windows.pack() };
  });
};
