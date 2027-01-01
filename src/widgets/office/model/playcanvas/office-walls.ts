import {
  ADDRESS_MIRRORED_REPEAT,
  type AppBase,
  Color,
  type Entity,
  type Material,
  Mesh,
  StandardMaterial,
  type Texture,
} from 'playcanvas';

import { SEAT_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { fadeAtDoorway } from '@/entities/walker/model/playcanvas/doorway-fade';
import { bookPose } from '@/entities/walker/model/playcanvas/room-book';
import {
  type DeskBatch,
  deskBatch,
  mountPart,
} from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, type Point, RAD } from '@/entities/walker/model/playcanvas/room-shapes';
import { archOutline, ball, box, extrude } from '@/entities/walker/model/playcanvas/shape-batch';
import { OFFICE_DOORWAY } from '@/widgets/office/model/office';

const wood = '#a75b32',
  honey = '#c47740',
  cream = '#f4ce9c',
  olive = '#777e45',
  shade = '#595d32',
  brass = '#e8a641';

/** 앞쪽 옆벽이 시작하는 z입니다. 창이 난 벽의 끝(1.35)과 겹쳐 기둥 뒤 틈으로 풍경이 새지 않습니다. */
const SIDE_WALL_BACK = 1.2;
/** 화면을 끝까지 축소해도 벽 위로 하늘이 보이지 않는 높이입니다. */
const SIDE_WALL_TOP = 16;
/** 가장 멀리 물러난 카메라보다 앞쪽입니다. 옆벽이 여기까지 이어져야 창밖 풍경이 벽 옆으로 드러나지 않습니다. */
const SIDE_WALL_FRONT = 20;

/** 내벽, 창틀, 아래쪽 판벽을 같은 기준선에서 쌓습니다. 방 안쪽이 각 벽의 +Z입니다. */
const wallAt = (
  batch: DeskBatch,
  origin: Point,
  yaw: number,
  width: number,
  opening?: readonly (readonly [number, number])[],
) => {
  const { at, turn } = bookPose(origin, yaw);
  // 벽에 묻힌 판자 뒷면과 그쪽으로 접힌 좁은 사면은 만들지 않습니다.
  const beam = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    b = 0.016,
  ) => {
    const shape = box(w, h, d, b);
    shape.indices = shape.indices.filter(
      (_, i) => shape.normals[shape.indices[i - (i % 3)] * 3 + 2] >= 0,
    );
    batch.add(shape, { at: at(x, y, z), turn, color, surface: 'wood' });
  };
  // 창 뒤는 막지 않습니다. 아치 위 회벽은 곡선과 윗선 사이만 잇습니다.
  const plaster = (x: number, bottom: number, end: number, top: number, other = bottom) => {
    batch.add(
      {
        positions: [x, bottom, 0, end, other, 0, end, top, 0, x, top, 0],
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
        indices: [0, 1, 2, 0, 2, 3],
      },
      { at: at(0, 0, -0.01), turn, color: cream, surface: 'plaster' },
    );
  };
  const panel = Math.min(1.18, (opening?.[0][1] ?? 6) - 0.09);
  if (opening) {
    const [left, bottom] = opening[0],
      right = opening[1][0];
    plaster(-width / 2, panel, left, SIDE_WALL_TOP);
    plaster(right, panel, width / 2, SIDE_WALL_TOP);
    plaster(left, panel, right, bottom);
    for (let i = 2; i < opening.length - 1; i++) {
      const [x, y] = opening[i],
        [nextX, nextY] = opening[i + 1];
      plaster(nextX, nextY, x, SIDE_WALL_TOP, y);
    }
  } else plaster(-width / 2, panel, width / 2, 6);
  beam(0, 0, 0.026, width, panel, 0.056, shade);
  const n = Math.round(width / 0.234);
  // 높은 판벽은 양옆에만 모따기를 둔 열린 단면입니다. 위아래는 몰딩 속에 들어갑니다.
  const w = width / n / 2;
  const inner = w - 0.009;
  const edge = inner + Math.hypot(w - inner, 0.078 - 0.055);
  const levels = [0.09, panel - 0.04];
  const slat = {
    positions: levels.flatMap(y => [-w, y, 0.055, -inner, y, 0.078, inner, y, 0.078, w, y, 0.055]),
    wrap: levels.flatMap(y => [-edge, y, -inner, y, inner, y, edge, y]),
    openWrap: true,
    normals: [0, 1].flatMap(() => [-0.75, 0, 0.66, 0, 0, 1, 0, 0, 1, 0.75, 0, 0.66]),
    indices: [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6],
    shades: [0.63, 0.76, 0.76, 0.63, 0.69, 1, 1, 0.69],
  };
  for (let i = 0; i < n; i++)
    batch.add(slat, {
      at: at(((i + 0.5) / n - 0.5) * width, 0, 0),
      turn,
      color: i % 2 ? olive : '#798147',
      surface: 'wood',
    });
  beam(0, 0, 0.085, width, 0.136, 0.096, '#606839');
  beam(0, panel - 0.057, 0.082, width, 0.093, 0.105, olive);
  beam(0, panel + 0.023, 0.076, width, 0.046, 0.087, shade);
  if (yaw) beam(0, 3.322, 0.072, width, 0.165, 0.189, wood);
  else for (const s of [-1, 1]) beam(s * 2.267, 3.322, 0.072, 2.747, 0.165, 0.189, wood);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.064);
    beam(x, 0, 0.091, 0.146, 3.38, 0.176, wood);
    beam(x, 3.052, 0.085, 0.18, 0.219, 0.211, wood);
    beam(x, 3.228, 0.087, 0.224, 0.092, 0.241, honey);
  }
  return { beam, at, turn };
};

/** 창틀은 가운데가 뚫린 단면입니다. 안쪽 면은 창살보다 깊게, 바깥쪽은 회벽 앞까지만 내립니다. */
const casing = (border: (inset: number) => readonly (readonly [number, number])[]) => {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    shades: number[] = [];
  const profile = [
    [0.103, -0.016, 0.71],
    [0.103, 0.073, 0.81],
    [0.082, 0.098, 1.1],
    [0.019, 0.113, 1.15],
    [0, 0.09, 0.96],
    [0, -0.124, 0.53],
  ];
  const loops = profile.map(([r]) => border(r));
  // 직선과 아치 모두 창틀 가운데 선을 따라 결을 내고, 단면을 따라 모따기까지 잇습니다.
  const path = border(profile[0][0] / 2);
  const wrap: number[] = [],
    distances = [0];
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i],
      [nextX, nextY] = path[(i + 1) % path.length];
    distances.push(distances[i] + Math.hypot(nextX - x, nextY - y));
  }
  let depth = 0;
  for (let j = 1; j < profile.length; j++) {
    const prev = loops[j - 1],
      next = loops[j];
    const dz = profile[j][1] - profile[j - 1][1];
    const nextDepth = depth + Math.hypot(profile[j][0] - profile[j - 1][0], dz);
    for (let i = 0; i < prev.length; i++) {
      const k = (i + 1) % prev.length,
        base = positions.length / 3;
      const a = prev[i],
        b = prev[k],
        c = next[i];
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      const nx = dy * dz,
        ny = -dx * dz,
        nz = dx * (c[1] - a[1]) - dy * (c[0] - a[0]);
      const len = Math.hypot(nx, ny, nz);
      for (const idx of [i, k])
        for (const row of [j - 1, j]) {
          positions.push(...loops[row][idx], profile[row][1]);
          normals.push(nx / len, ny / len, nz / len);
          shades.push(profile[row][2]);
          wrap.push(distances[idx === i ? i : i + 1], row === j ? nextDepth : depth);
        }
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    depth = nextDepth;
  }
  return { positions, normals, indices, shades, wrap };
};

/** 창틀과 독립된 두 면을 방 밖에 세웁니다. 지평선은 같은 높이에 있고 창 가까이 갈수록 더 넓게 보입니다. */
const windows = (app: AppBase, root: Entity, batch: DeskBatch, map: Texture) => {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (const s of [-1, 1]) {
    const left = s < 0,
      w = left ? 3.03 : 2.21,
      h = left ? 2.202 : 1.841,
      y = left ? 0.781 : 1.274;
    const outline = (margin: number) => {
      const r = w / 2 + margin;
      const points = left
        ? [
            [-r, 0],
            [r, 0],
            [r, h + 2 * margin],
            [-r, h + 2 * margin],
          ]
        : archOutline(2 * r, h + 2 * margin);
      return points.map(([x, v]) => [x, y + v - margin] as const);
    };
    const origin: Point = [s * 4.14, 0, -0.452];
    const { at, turn, beam } = wallAt(batch, origin, -s * 72, 3.79, outline(0.035));
    batch.add(casing(outline), { at: origin, turn, color: wood, surface: 'wood', grainAxis: 'x' });
    const offset = positions.length / 3;
    const garden = bookPose([s * 6.65, 0, -2.34], -s * 47);
    // 땅은 창 아래까지 완만하게 접어 내립니다. 내려다볼 때도 풀밭이 수직으로 늘어나지 않습니다.
    const rows = [
      [-0.14, 5, 1],
      [-0.08, 1.35, 0.932],
      [0.69, 0, 0.806],
      [3.86, 0, 0.02],
      [15, 0, 0],
    ];
    rows.forEach(([height, depth, v], i) => {
      for (const side of [-1, 1]) {
        positions.push(...garden.at(side * 9, height, depth));
        uv.push(0.5 + side * 2.02 + s * 0.41, v);
      }
      const k = offset + 2 * i;
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    });
    for (const x of left ? [-0.51, 0.51] : [0]) beam(x, y, 0.012, 0.078, h, 0.077, wood);
    beam(0, y - 0.087, 0.092, w + 0.24, 0.102, 0.283, honey);
    if (!left) {
      beam(0, y + 0.814, 0.014, w, 0.086, 0.08, wood);
      continue;
    }
    beam(0, 0, 0.413, 3.27, SEAT_HEIGHT - 0.104, 0.706, wood);
    beam(0, 0.06, 0.759, 3.302, 0.075, 0.109, honey);
    for (const x of [-1.04, 0, 1.04]) {
      beam(x, 0.141, 0.775, 0.984, 0.177, 0.028, '#b56635');
      const cushion = box(1.04, 0.154, 0.631, 0.046);
      batch.add(cushion, {
        at: at(x, SEAT_HEIGHT - 0.154, 0.489),
        turn,
        color: '#8b994f',
        finish: 'cloth',
      });
    }
    const pillow = ball(1, 10);
    pillow.positions = pillow.positions.map(c => Math.sign(c) * Math.abs(c) ** 0.49);
    batch.add(pillow, {
      at: at(0.817, 0.719, 0.471),
      turn: [-13, 45, -9],
      scale: [0.341, 0.289, 0.155],
      color: '#ffbc40',
      finish: 'cloth',
    });
  }
  const mesh = new Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setUvs(0, uv);
  mesh.setIndices(indices);
  mesh.update();
  const paint = new StandardMaterial();
  paint.useLighting = false;
  paint.diffuse = new Color(0, 0, 0);
  paint.emissive = new Color(1, 1, 1);
  // 창을 비스듬히 볼 때 풍경 끝의 한 줄이 옆으로 늘어나는 것을 막습니다.
  map.addressU = ADDRESS_MIRRORED_REPEAT;
  paint.emissiveMap = map;
  paint.update();
  mountPart(app, root, 'office-garden', mesh, paint, false).once('destroy', () => paint.destroy());
};
/** 시곗바늘은 축을 중심으로 독립적으로 돌립니다. 테두리·눈금은 벽과 함께 그립니다. */
const clock = (app: AppBase, root: Entity, batch: DeskBatch, material: Material) => {
  const y = 2.592;
  batch.add(
    lathe(
      [
        [0.623, 0],
        [0.641, 0.036],
        [0.64, 0.084],
        [0.622, 0.103],
        [0.571, 0.106],
      ],
      56,
    ),
    { at: [0, y, -2.18], turn: [90, 0, 0], color: '#53612f' },
  );
  batch.add(
    lathe(
      [
        [0.591, 0],
        [0.592, 0.032],
        [0.577, 0.052],
        [0.548, 0.052],
        [0.533, 0.029],
        [0.533, 0.008],
      ],
      56,
    ),
    { at: [0, y, -2.096], turn: [90, 0, 0], color: brass, finish: 'brass' },
  );
  batch.add(
    lathe(
      [
        [0.539, 0],
        [0, 0],
      ],
      56,
    ),
    { at: [0, y, -2.083], turn: [90, 0, 0], color: '#ffe5a9' },
  );
  for (let i = 0; i < 12; i++) {
    const a = 30 * i;
    batch.add(box(0.034, 0.097, 0.034, 0.009), {
      at: [0.403 * Math.sin(a * RAD), y + 0.403 * Math.cos(a * RAD), -2.061],
      turn: [0, 0, -a],
      color: '#be7329',
    });
  }
  for (const [name, h, w, z] of [
    ['office-hour', 0.304, 0.052, -2.032],
    ['office-minute', 0.407, 0.033, -2.006],
  ] as const) {
    const hand = deskBatch();
    hand.block([0, h * 0.39, 0], [w, h, 0.023], '#643623', 0.007);
    mountPart(app, root, name, hand.build(app.graphicsDevice), material, false).setLocalPosition(
      0,
      y,
      z,
    );
  }
  batch.add(ball(0.062, 7), { at: [0, y, -1.995], color: '#8f4b26' });
  batch.add(ball(0.031, 6), { at: [0, y, -1.95], color: brass, finish: 'brass' });
};
/** 박공을 받치는 리브, 황동 벽등, 뒤쪽의 책꽂이 홈입니다. */
export const addOfficeWalls = (
  app: AppBase,
  root: Entity,
  material: StandardMaterial,
  map: Texture,
) => {
  const batch = deskBatch();
  const sides = deskBatch();
  const { beam } = wallAt(batch, [0, 0, -2.243], 0, 7.26);
  batch.add(
    lathe(
      [
        [1.008, 0.117],
        [1.008, -0.025],
        [1.036, -0.051],
        [1.158, -0.051],
        [1.183, -0.025],
        [1.183, 0.116],
      ],
      24,
      -56,
      56,
    ),
    { at: [0, 2.785, -2.058], turn: [-90, 0, 0], color: wood, surface: 'wood' },
  );
  for (const s of [-1, 1]) {
    for (const x of [1.128, 2.437]) {
      beam(s * x, 3.44, 0.062, 0.134, 2.36, 0.137, wood);
    }
    {
      batch.add(box(0.144, 1.985, 0.159, 0.022), {
        at: [s * 3.46, 3.396, -2.112],
        turn: [0, 0, s * 45],
        color: wood,
        surface: 'wood',
      });
    }
    batch.add(
      lathe(
        [
          [0.123, 0],
          [0.136, 0.026],
          [0.131, 0.058],
          [0.075, 0.09],
          [0.042, 0.128],
          [0, 0.13],
        ],
        18,
      ),
      { at: [s * 1.19, 2.177, -2.239], turn: [90, 0, 0], color: '#bb722f', finish: 'brass' },
    );
    batch.block([s * 1.19, 2.221, -2.064], [0.065, 0.078, 0.194], brass, 0.018, 'brass');
    batch.block([s * 1.19, 2.275, -1.988], [0.063, 0.153, 0.069], brass, 0.018, 'brass');

    batch.add(
      lathe(
        [
          [0.054, 0],
          [0.091, 0.028],
          [0.094, 0.067],
          [0, 0.068],
        ],
        16,
      ),
      { at: [s * 1.19, 2.245, -1.988], color: brass, finish: 'brass' },
    );
    // 가까운 쪽 벽은 카메라에서 안쪽 면만 보이도록 열어 둡니다. 바닥이 끝나는 선부터는 배경색으로 풍경을 가립니다.
    const half = (SIDE_WALL_FRONT - SIDE_WALL_BACK) / 2;
    sides.add(
      {
        positions: [-half, 0, 0, half, 0, 0, half, SIDE_WALL_TOP, 0, -half, SIDE_WALL_TOP, 0],
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
        indices: [0, 1, 2, 0, 2, 3],
      },
      {
        at: [s * 4.721, 0, SIDE_WALL_BACK + half],
        turn: [0, -s * 90, 0],
        color: cream,
        surface: 'plaster',
      },
    );
  }
  batch.add(extrude(archOutline(1.766, 1.276), 0.044, 0.011), {
    at: [2.39, 2.132, -2.213],
    scale: [1, 0.679, 1],
    color: '#ab7041',
    surface: 'wood',
  });
  batch.add(extrude(archOutline(1.676, 1.203), 0.047, 0.012), {
    at: [2.39, 2.132, -2.187],
    scale: [1, 0.675, 1],
    color: '#8d5a34',
    surface: 'wood',
  });
  batch.block([0, 10.72, -2.342], [10, 9.66, 0.104], wood, undefined, true);
  for (let i = 0; i < 6; i++)
    beam(0, 4.363 + i * 0.271, 0.129, 7.26, 0.274, 0.146, i % 2 ? wood : '#9d552c');
  windows(app, root, batch, map);
  clock(app, root, batch, material);
  mountPart(app, root, 'office-walls', batch.build(app.graphicsDevice), material, false);
  // 캐릭터와 가구도 쓰는 재질이라 복제한 쪽에만 페이드를 넣습니다. 등의 밝기 배열은 원본과 함께 씁니다.
  const fading = material.clone();
  fadeAtDoorway(fading, OFFICE_DOORWAY);
  fading.update();
  mountPart(app, root, 'office-side-walls', sides.build(app.graphicsDevice), fading, false).once(
    'destroy',
    () => fading.destroy(),
  );
};
