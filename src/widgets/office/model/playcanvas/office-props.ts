import {
  type AppBase,
  Color,
  type Entity,
  type Material,
  Quat,
  StandardMaterial,
  Vec3,
} from 'playcanvas';

import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import {
  type DeskBatch,
  deskBatch,
  mountPart,
} from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, type Point, RAD } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, extrude } from '@/entities/walker/model/playcanvas/shape-batch';

const BRASS = '#e9a440';
const IVORY = '#f3daaf';
const PAPER = '#ffefc9';
const PRINT = [2.42, 1.23, -1.43] as const;
type Shape = Parameters<DeskBatch['add']>[0];

/** 기울어진 표지와 게임기에 붙은 조각을 방의 고정 메시 안에 함께 담습니다. */
const pose = (batch: DeskBatch, origin: Point, angles: Point) => {
  const rotation = new Quat().setFromEulerAngles(...angles);
  /** 면의 방향과 위치에 같은 회전을 적용합니다. */
  return (shape: Shape, offset: Point, color: string, tilt?: Point) => {
    const p = rotation.transformVector(new Vec3(...offset));
    const a =
      tilt &&
      rotation
        .clone()
        .mul(new Quat().setFromEulerAngles(...tilt))
        .getEulerAngles();
    batch.add(shape, {
      at: [origin[0] + p.x, origin[1] + p.y, origin[2] + p.z],
      color,
      turn: a ? [a.x, a.y, a.z] : angles,
    });
  };
};
type Place = ReturnType<typeof pose>;

/** 사진과 인쇄 선에 쓰는 단면입니다. 윤곽을 앞에서 보아 반시계 방향으로 잇습니다. */
const ink = (points: readonly (readonly [number, number])[]) => ({
  positions: points.flatMap(([x, y]) => [x, y, 0]),
  normals: points.flatMap(() => [0, 0, 1]),
  indices: points.slice(2).flatMap((_, i) => [0, i + 1, i + 2]),
});

/** 얇은 부품의 뒷면은 바탕에 붙어 있습니다. 옆면과 가장자리의 밝은 사면만 남깁니다. */
const panel = (w: number, h: number, r = 0, d = 0) => {
  const points: [number, number][] = [];
  const segments = r >= 0.032 ? 3 : r >= 0.012 ? 2 : 1;
  const step = 90 / segments;
  for (const [x, y, a] of [
    [1, 1, 0],
    [-1, 1, 90],
    [-1, -1, 180],
    [1, -1, 270],
  ]) {
    for (let i = 0; i <= (r ? segments : 0); i++) {
      const t = (a + i * step) * RAD;
      points.push([x * (w / 2 - r) + r * Math.cos(t), y * (h / 2 - r) + r * Math.sin(t)]);
    }
  }
  const shape = ink(points);
  if (!d) return shape;
  const { positions, normals, indices } = shape;
  const n = points.length;
  const bevel = Math.min(d * 0.43, r * 0.45);
  for (const [i, [x, y]] of points.entries()) {
    const a = (Math.floor(i / (segments + 1)) * 90 + (i % (segments + 1)) * step) * RAD;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    positions.splice(i * 3, 3, x - dx * bevel, y - dy * bevel, d);
    positions.push(x, y, d - bevel, x, y, 0);
    normals.push(dx, dy, 0.28, dx, dy, 0);
    const j = (i + 1) % n,
      b = n + 2 * i,
      c = n + 2 * j;
    indices.push(i, b, c, i, c, j, b, b + 1, c + 1, b, c + 1, c);
  }
  return shape;
};

/** 창밖의 언덕을 사진과 게임 화면에 함께 넣습니다. 색면은 각각 두세 개의 삼각형으로 이어집니다. */
const landscape = (
  add: Place,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  play = false,
) => {
  add(panel(w, h * 0.8, 0.014), [x, y + h * 0.1, z], '#76c9e5');
  /** 그림 속 좌표를 종이 중앙 기준으로 환산합니다. */
  const draw = (color: string, layer: number, points: readonly (readonly [number, number])[]) =>
    add(ink(points.map(([u, v]) => [w * u, h * v])), [x, y, z + 0.001 * layer], color);
  for (const [u, v] of [
    [-0.29, 0.24],
    [0.25, 0.31],
  ]) {
    draw('#fff4ce', 1, [
      [u - 0.135, v],
      [u + 0.135, v],
      [u + 0.1, v + 0.064],
      [u + 0.04, v + 0.088],
      [u, v + 0.15],
      [u - 0.06, v + 0.13],
    ]);
  }
  draw('#87ad53', 1, [
    [-0.5, -0.28],
    [0.24, -0.28],
    [-0.1, -0.06],
    [-0.25, 0.018],
    [-0.36, 0.01],
    [-0.5, -0.065],
  ]);
  draw('#639447', 2, [
    [-0.32, -0.3],
    [0.5, -0.3],
    [0.5, 0.035],
    [0.33, 0.092],
    [0.23, 0.084],
    [0.1, 0.02],
  ]);
  draw('#acc752', 3, [
    [-0.5, -0.44],
    [-0.48, -0.483],
    [-0.45, -0.5],
    [0.45, -0.5],
    [0.48, -0.483],
    [0.5, -0.44],
    [0.5, -0.28],
    [0.05, -0.19],
    [-0.25, -0.184],
    [-0.5, -0.22],
  ]);
  if (play)
    draw('#fff9dc', 4, [
      [-0.095, -0.19],
      [0.15, 0],
      [-0.095, 0.2],
    ]);
};

/** 황동 고리는 종이에 묻히는 반원 아래를 비웁니다. */
const loop = (radius: number, wire: number, sides: number, from: number, to: number) => {
  const shape = lathe(
    Array.from(
      { length: 7 },
      (_, i) =>
        [radius + wire * Math.cos((i * Math.PI) / 3), wire * Math.sin((i * Math.PI) / 3)] as const,
    ),
    sides,
    from,
    to,
  );
  // 각 고리의 중심선을 기준으로 법선을 이어 금속에 맺히는 빛이 끊기지 않게 합니다.
  for (let i = 0; i < shape.positions.length; i += 3) {
    const x = shape.positions[i],
      z = shape.positions[i + 2];
    const k = 1 - radius / Math.hypot(x, z);
    shape.normals[i] = x * k;
    shape.normals[i + 1] = shape.positions[i + 1];
    shape.normals[i + 2] = z * k;
  }
  return shape;
};

/** 경사진 독서대와 적갈색 가죽 표지, 두 장의 속지를 만들고 네 귀의 사진 고정대와 클립을 답니다. */
const binder = (batch: DeskBatch) => {
  const tilt = 20,
    half = 0.466;
  const lift = half * Math.tan(tilt * RAD);
  const bottom = DESK_HEIGHT + 0.016;
  batch.add(
    extrude(
      [
        [-half, 0],
        [half, 0],
        [half, 0.052],
        [-half, 0.052 + 2 * lift],
      ],
      1.46,
      0.022,
    ),
    { at: [0, bottom, 0], turn: [0, -90, 0], surface: 'wood', color: '#b56a3c' },
  );
  const place = pose(batch, [0, bottom + 0.052 + lift, 0], [tilt - 90, 0, 0]);
  place(panel(1.38, 0.934, 0.057, 0.032), [0, 0, 0], '#793224');
  for (const sign of [-1, 1]) {
    place(panel(0.66, 0.893, 0.039, 0.012), [sign * 0.343, 0, 0.032], '#ac4a31');
    place(panel(0.573, 0.82, 0.028, 0.018), [sign * 0.323, 0, 0.044], '#deb77e');
    place(panel(0.568, 0.811, 0.026, 0.009), [sign * 0.321, 0.003, 0.062], PAPER);
  }
  const arc = loop(0.076, 0.013, 10, -90, 90);
  const hole = panel(0.04, 0.04, 0.019);
  for (const y of [-0.31, -0.11, 0.11, 0.31]) {
    for (const x of [-0.076, 0.076]) place(hole, [x, y, 0.072], '#8e562f');
    place(arc, [0, y, 0.071], BRASS);
  }
  // 왼쪽 사진은 네 귀를 끼우고 오른쪽 이력서는 황동 집게로 고정합니다.
  place(panel(0.402, 0.344, 0.012, 0.009), [-0.338, 0.16, 0.071], '#f3ce90');
  landscape(place, -0.338, 0.16, 0.081, 0.368, 0.306);
  const corner = ink([
    [0, 0],
    [0.06, 0],
    [0, 0.06],
  ]);
  for (const [dx, dy, angle] of [
    [-1, -1, 0],
    [1, -1, 90],
    [1, 1, 180],
    [-1, 1, 270],
  ])
    place(corner, [-0.338 + 0.204 * dx, 0.16 + 0.173 * dy, 0.086], BRASS, [0, 0, angle]);
  for (const [i, width] of [0.4, 0.369, 0.265].entries())
    place(panel(width, 0.014), [-0.536 + width / 2, -0.117 - i * 0.077, 0.072], '#bc885b');
  for (const top of [0.29, -0.058]) {
    place(panel(0.211, 0.03), [0.25, top, 0.072], '#994f32');
    for (const [i, width] of [0.394, 0.358, 0.402, 0.253].entries())
      place(panel(width, 0.014), [0.145 + width / 2, top - 0.066 - i * 0.054, 0.072], '#bc885b');
  }
  place(panel(0.111, 0.067, 0.014, 0.014), [0.48, 0.381, 0.071], BRASS);
  place(loop(0.028, 0.005, 8, -90, 90), [0.48, 0.402, 0.083], '#ffe1a0', [-90, 0, 0]);
};

/** 황동 펜촉과 몸통, 클립이 같은 축을 따라 놓입니다. */
const pen = (batch: DeskBatch) => {
  const put = pose(batch, [1.015, DESK_HEIGHT + 0.052, 0.04], [-90, -32, 0]);
  const center: Point = [0, 0, 0];
  put(
    lathe(
      [
        [0.026, -0.235],
        [0.033, -0.198],
        [0.034, 0.217],
        [0.028, 0.231],
        [0, 0.231],
      ],
      9,
    ),
    center,
    '#385848',
  );
  put(
    lathe(
      [
        [0, -0.308],
        [0.011, -0.291],
        [0.028, -0.235],
      ],
      10,
    ),
    center,
    BRASS,
  );
  for (const y of [0.028, 0.187])
    put(
      lathe(
        [
          [0.036, 0],
          [0.036, 0.017],
        ],
        9,
      ),
      [0, y, 0],
      BRASS,
    );
  put(panel(0.014, 0.119, 0.006, 0.009), [0, 0.143, 0.032], '#ffc05e');
};

/** 연구실 녹색 유리 갓을 옆에서 받치도록 두 원호를 잇고, 전구는 고정된 발광 메시로 분리합니다. */
const lamp = (batch: DeskBatch, light: DeskBatch) => {
  const x = -1.045,
    y = DESK_HEIGHT + 0.016,
    z = -0.086;
  batch.add(
    lathe(
      [
        [0.18, 0],
        [0.19, 0.011],
        [0.185, 0.053],
        [0.17, 0.07],
        [0.092, 0.074],
        [0.059, 0.113],
        [0.048, 0.166],
        [0.055, 0.17],
        [0.055, 0.198],
        [0.026, 0.205],
        [0.026, 0.23],
      ],
      18,
    ),
    { at: [x, y, z], color: BRASS },
  );
  const r = 0.255,
    dx = r * (1 - Math.sin(36 * RAD)),
    dy = r * Math.cos(36 * RAD);
  const arm = x - 2 * dx,
    hinge = y + 0.23 + 2 * dy;
  batch.add(loop(r, 0.026, 7, 36, 90), {
    at: [x - r, y + 0.23, z],
    turn: [-90, 0, 0],
    color: BRASS,
  });
  batch.add(loop(r, 0.026, 7, -144, -90), {
    at: [arm + r, hinge, z],
    turn: [-90, 0, 0],
    color: BRASS,
  });
  batch.add(
    lathe(
      [
        [0.026, 0],
        [0.026, 0.074],
      ],
      8,
    ),
    { at: [arm, hinge, z], color: BRASS },
  );
  batch.add(
    lathe(
      [
        [0, -0.066],
        [0.033, -0.066],
        [0.043, -0.056],
        [0.043, -0.007],
        [0.035, 0.0],
        [0.035, 0.121],
      ],
      12,
    ),
    { at: [arm, hinge + 0.074, z], turn: [0, 0, -90], color: BRASS },
  );
  const at: Point = [arm + 0.36, hinge - 0.016, z];
  const shade = lathe(
    [
      [0, 0, 0.65],
      [0.165, 0],
      [0.18, 0.016],
      [0.18, 0.068],
      [0.172, 0.141],
      [0.145, 0.206],
      [0.11, 0.241],
      [0.062, 0.255],
      [0, 0.257],
    ],
    24,
  );
  // 반구의 절단면을 제외한 갓 윗부분에서 세로 방향의 반사광을 이읍니다.
  for (let i = 0; i < shade.positions.length; i += 3) {
    if (shade.positions[i + 1] < 0.016) continue;
    shade.normals[i] = shade.positions[i];
    shade.normals[i + 1] = Math.max(0, shade.positions[i + 1] - 0.072);
    shade.normals[i + 2] = shade.positions[i + 2];
  }
  batch.add(shade, { at, scale: [1.72, 1, 1], color: '#478152' });
  light.add(
    lathe(
      [
        [0, -0.05],
        [0.085, -0.039],
        [0.127, -0.018],
        [0.135, 0.004],
      ],
      18,
    ),
    { at, scale: [1.56, 1, 1], color: '#ffecab' },
  );
};

/** 기울인 화면과 십자 버튼을 같은 축으로 눕힙니다. 충전 독의 아래쪽과 버튼 뒷면은 열어 둡니다. */
const consoleDock = (batch: DeskBatch, light: DeskBatch) => {
  const x = -2.55,
    y = 0.72,
    z = 0.32;
  batch.add(panel(0.54, 0.355, 0.061, 0.135), {
    at: [x, y, z],
    turn: [-90, 16, 0],
    color: '#e4472e',
  });
  const base: Point = [x, y + 0.364, z - 0.085],
    turn: Point = [-13, 16, 0];
  const device = pose(batch, base, turn);
  device(panel(0.406, 0.563, 0.046), [0, 0, 0], '#a83928', [0, 180, 0]);
  device(panel(0.406, 0.563, 0.046, 0.049), [0, 0, 0], '#a83928');
  device(panel(0.408, 0.562, 0.044, 0.058), [0, 0, 0.049], '#fa5736');
  device(panel(0.343, 0.305, 0.033, 0.012), [0, 0.093, 0.107], '#3d322a');
  landscape(pose(light, base, turn), 0, 0.093, 0.12, 0.282, 0.238, true);
  const key = lathe(
    [
      [0.031, 0],
      [0.031, 0.014],
      [0.026, 0.021],
      [0, 0.023],
    ],
    12,
  );
  for (const [u, v] of [
    [0.138, -0.12],
    [0.061, -0.162],
  ])
    device(key, [u, v, 0.107], '#ffc44b', [90, 0, 0]);
  device(panel(0.136, 0.046, 0.009, 0.025), [-0.099, -0.139, 0.107], '#322b2a');
  for (const side of [-1, 1])
    device(panel(0.046, 0.055, 0.007, 0.025), [-0.099, -0.139 + side * 0.041, 0.107], '#322b2a');
};

/** 조명에 영향받지 않는 전구와 상태등입니다. 재질은 방을 닫을 때 메시와 함께 버립니다. */
const glow = (app: AppBase, parent: Entity, batch: DeskBatch, name: string, color: string) => {
  const material = new StandardMaterial();
  material.useLighting = false;
  material.diffuse = new Color(0, 0, 0);
  material.emissive = new Color().fromString(color);
  material.emissiveVertexColor = true;
  material.vertexColorGamma = true;
  material.update();
  mountPart(app, parent, name, batch.build(app.graphicsDevice), material, false).once(
    'destroy',
    () => material.destroy(),
  );
  return material;
};

const STATUS = { off: '#484231', red: '#ff4b32', green: '#84ff89' };

/** 출력 구멍에서 용지가 같은 경사로 빠져나오도록 앞면을 분리합니다. 위쪽 급지대의 종이는 고정합니다. */
const printer = (app: AppBase, parent: Entity, batch: DeskBatch, material: Material) => {
  const [x, y, z] = PRINT;
  const place = pose(batch, PRINT, [0, 0, 0]);
  batch.block([x, y + 0.19, z], [0.91, 0.38, 0.623], IVORY, 0.069);
  place(panel(0.557, 0.093, 0.021, 0.007), [0, 0.38, -0.133], '#99643d', [-90, 0, 0]);
  place(panel(0.454, 0.235, 0.012, 0.012), [0, 0.448, -0.16], PAPER, [-19, 0, 0]);
  place(panel(0.454, 0.235, 0.012), [0, 0.448, -0.16], PAPER, [19, 180, 0]);
  place(panel(0.678, 0.279, 0.029, 0.012), [-0.035, 0.175, 0.312], '#e5be87');
  place(panel(0.668, 0.271, 0.024, 0.009), [-0.035, 0.175, 0.324], '#f6dcb0');
  place(panel(0.56, 0.109, 0.017, 0.005), [-0.035, 0.114, 0.333], '#96663b');
  place(panel(0.535, 0.089, 0.01, 0.004), [-0.035, 0.114, 0.338], '#3c2c23');
  place(panel(0.133, 0.049, 0.024, 0.007), [-0.035, 0.231, 0.333], '#ca9e68');
  place(
    lathe(
      [
        [0.042, 0],
        [0.042, 0.009],
        [0.035, 0.017],
        [0, 0.018],
      ],
      18,
    ),
    [0.364, 0.224, 0.312],
    '#deac69',
    [90, 0, 0],
  );
  place(panel(0.038, 0.009, 0.004), [0.364, 0.224, 0.331], '#875832');

  const indicator = deskBatch();
  indicator.add(panel(0.107, 0.029, 0.014), {
    at: [x - 0.035, y + 0.231, z + 0.341],
    color: '#ffffff',
  });
  const bulb = glow(app, parent, indicator, 'printer-light', STATUS.off);
  const output = deskBatch();
  output.add(panel(0.457, 0.45, 0.009, 0.008), { color: PAPER });
  output.add(panel(0.457, 0.45, 0.009), { color: PAPER, turn: [0, 180, 0] });
  const paper = mountPart(app, parent, 'printout', output.build(app.graphicsDevice), material);
  const angle = 15;
  paper.setLocalEulerAngles(angle - 90, 0, 0);
  let last = -1,
    previous: keyof typeof STATUS = 'off';
  /** 대기 중에는 변환도 재질도 갱신하지 않습니다. */
  const update = (progress: number, led: keyof typeof STATUS) => {
    if (progress !== last) {
      last = progress;
      const feed = 0.2 * progress - 0.11;
      paper.setLocalPosition(
        x - 0.035,
        y + 0.122 - feed * Math.sin(angle * RAD),
        z + 0.342 + feed * Math.cos(angle * RAD),
      );
    }
    if (led !== previous) {
      previous = led;
      bulb.emissive = new Color().fromString(STATUS[led]);
      bulb.update();
    }
  };
  update(0, 'off');
  return { update };
};

/** 책상 패드, 바인더와 문구류, 게임기와 프린터를 가구의 고정 메시에 이어 붙입니다. */
export const addOfficeProps = (
  app: AppBase,
  parent: Entity,
  batch: DeskBatch,
  material: Material,
) => {
  batch.add(panel(2.68, 1.122, 0.075, 0.016), {
    at: [0, DESK_HEIGHT, 0],
    turn: [-90, 0, 0],
    color: '#627140',
  });
  binder(batch);
  pen(batch);
  const light = deskBatch();
  for (const s of [-1, 1])
    light.add(ball(0.154, 10), { at: [s * 1.19, 2.452, -1.988], color: '#fff2ba' });
  lamp(batch, light);
  consoleDock(batch, light);
  glow(app, parent, light, 'desk-lights', '#ffffff');
  return printer(app, parent, batch, material);
};
