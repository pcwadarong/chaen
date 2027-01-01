import {
  type AppBase,
  BoundingBox,
  Color,
  Entity,
  type Material,
  OrientedBox,
  Quat,
  type Ray,
  StandardMaterial,
  Vec3,
} from 'playcanvas';

import { DESK_HEIGHT } from '@/entities/walker/model/figure-dimensions';
import { drawHills, ink, loop, panel } from '@/entities/walker/model/playcanvas/room-binder';
import type { RoomLamp } from '@/entities/walker/model/playcanvas/room-lamps';
import { createTwinkle, type RoomProp } from '@/entities/walker/model/playcanvas/room-motion';
import {
  type DeskBatch,
  deskBatch,
  fillet,
  mountPart,
} from '@/entities/walker/model/playcanvas/room-parts';
import { lathe, type Point, RAD } from '@/entities/walker/model/playcanvas/room-shapes';
import { ball, extrude } from '@/entities/walker/model/playcanvas/shape-batch';
import { OFFICE_PROPS } from '@/widgets/office/model/office';
import { type OfficeNote, printNote } from '@/widgets/office/model/playcanvas/office-note';

const { lamp: stand, game, printer: print } = OFFICE_PROPS;

/** 첫 칸은 스탠드, 그 다음은 시계 양옆의 벽등입니다. */
export const OFFICE_LAMPS: readonly RoomLamp[] = [
  {
    at: stand.at(0.15, 0.594, 0),
    center: stand.at(0.05, 0.49, 0),
    half: stand.size(0.42, 0.42, 0.21),
  },
  ...[-1, 1].map(
    (side): RoomLamp => ({ at: [side * 1.19, 2.452, -1.988], half: [0.225, 0.265, 0.22] }),
  ),
];
const BRASS = { color: '#e9a440', finish: 'brass' } as const;
const IVORY = '#f3daaf';
const PAPER = '#ffefc9';
type Parts = Pick<DeskBatch, 'add'>;

/** 고정 부품은 정점을 합칠 때 배치하므로 소품마다 별도의 그리기 호출이 생기지 않습니다. */
const fitted = (batch: DeskBatch, item: typeof stand): Parts => ({
  add: (shape, { at = [0, 0, 0], scale = 1, ...paint }) =>
    batch.add(shape, {
      ...paint,
      at: item.at(...at),
      scale: typeof scale === 'number' ? scale * item.scale : item.size(...scale),
    }),
});
/** 들어 올린 종이의 밝기입니다. */
const HELD_LIGHT = 0.96;
const SHEET = [0.457, 0.45] as const;
type Shape = Parameters<DeskBatch['add']>[0];
type Paint = Pick<Parameters<DeskBatch['add']>[1], 'color' | 'finish'>;

/** 기울어진 표지와 게임기에 붙은 조각을 방의 고정 메시 안에 함께 담습니다. */
const pose = (batch: Parts, origin: Point, angles: Point) => {
  const rotation = new Quat().setFromEulerAngles(...angles);
  /** 면의 방향과 위치에 같은 회전을 적용합니다. */
  return (shape: Shape, offset: Point, paint: string | Paint, tilt?: Point) => {
    const p = rotation.transformVector(new Vec3(...offset));
    const a =
      tilt &&
      rotation
        .clone()
        .mul(new Quat().setFromEulerAngles(...tilt))
        .getEulerAngles();
    batch.add(shape, {
      at: [origin[0] + p.x, origin[1] + p.y, origin[2] + p.z],
      ...(typeof paint === 'string' ? { color: paint } : paint),
      turn: a ? [a.x, a.y, a.z] : angles,
    });
  };
};
type Place = ReturnType<typeof pose>;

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
  drawHills(draw);
  if (play)
    draw('#fff9dc', 4, [
      [-0.095, -0.19],
      [0.15, 0],
      [-0.095, 0.2],
    ]);
};

/** 경사진 독서대와 적갈색 가죽 표지, 두 장의 속지를 만들고 네 귀의 사진 고정대와 클립을 답니다. */
const binder = (batch: Parts) => {
  const tilt = 20,
    half = 0.466;
  const lift = half * Math.tan(tilt * RAD);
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
    { turn: [0, -90, 0], surface: 'wood', color: '#b56a3c' },
  );
  const place = pose(batch, [0, 0.052 + lift, 0], [tilt - 90, 0, 0]);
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
  place(
    loop(0.028, 0.005, 8, -90, 90),
    [0.48, 0.402, 0.083],
    { color: '#ffe1a0', finish: 'brass' },
    [-90, 0, 0],
  );
};

/** 황동 펜촉과 몸통, 클립이 같은 축을 따라 놓입니다. */
const pen = (batch: Parts) => {
  const put = pose(batch, [0, 0.036, 0], [-90, -32, 0]);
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
  put(panel(0.014, 0.119, 0.006, 0.009), [0, 0.143, 0.032], { color: '#ffc05e', finish: 'brass' });
};

/** 연구실 녹색 유리 갓을 옆에서 받치도록 두 원호를 잇고, 전구는 고정된 발광 메시로 분리합니다. */
const lamp = (batch: Parts, light: Parts) => {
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
    { ...BRASS },
  );
  const r = 0.255,
    dx = r * (1 - Math.sin(36 * RAD)),
    dy = r * Math.cos(36 * RAD);
  const arm = -2 * dx,
    hinge = 0.23 + 2 * dy;
  batch.add(loop(r, 0.026, 7, 36, 90), {
    at: [-r, 0.23, 0],
    turn: [-90, 0, 0],
    ...BRASS,
  });
  batch.add(loop(r, 0.026, 7, -144, -90), {
    at: [arm + r, hinge, 0],
    turn: [-90, 0, 0],
    ...BRASS,
  });
  batch.add(
    lathe(
      [
        [0.026, 0],
        [0.026, 0.074],
      ],
      8,
    ),
    { at: [arm, hinge, 0], ...BRASS },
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
    { at: [arm, hinge + 0.074, 0], turn: [0, 0, -90], ...BRASS },
  );
  const at: Point = [arm + 0.36, hinge - 0.016, 0];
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
  batch.add(shade, { at, scale: [1.72, 1, 1], color: '#478152', finish: 'glass' });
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
    { at, scale: [1.56, 1, 1], color: '#ffecab', bulb: 0 },
  );
};

/** 기울인 화면과 십자 버튼을 같은 축으로 눕힙니다. 충전 독의 아래쪽과 버튼 뒷면은 열어 둡니다. */
const consoleDock = (app: AppBase, parent: Entity, batch: Parts): RoomProp => {
  batch.add(panel(0.54, 0.355, 0.061, 0.135), {
    turn: [-90, 16, 0],
    color: '#e4472e',
  });
  const base: Point = [0, 0.364, -0.085],
    turn: Point = [-13, 16, 0];
  const device = pose(batch, base, turn);
  device(panel(0.406, 0.563, 0.046), [0, 0, 0], '#a83928', [0, 180, 0]);
  device(panel(0.406, 0.563, 0.046, 0.049), [0, 0, 0], '#a83928');
  device(panel(0.408, 0.562, 0.044, 0.058), [0, 0, 0.049], '#fa5736');
  device(panel(0.343, 0.305, 0.033, 0.012), [0, 0.093, 0.107], '#3d322a');
  const picture = deskBatch();
  landscape(pose(fitted(picture, game), base, turn), 0, 0.093, 0.12, 0.282, 0.238, true);
  const screen = glow(app, parent, picture, 'console-screen', '#ffffff');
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

  const dock = new Entity('console-stars', app);
  dock.setLocalPosition(...game.at(...base));
  dock.setLocalScale(game.scale, game.scale, game.scale);
  dock.setLocalEulerAngles(...turn);
  parent.addChild(dock);
  const paint = glowPaint('#fff3b8');
  dock.once('destroy', () => paint.destroy());
  const stars = STARS.map(([u, v, radius]) => {
    const star = deskBatch();
    star.add(sparkle(radius), { color: '#ffffff' });
    const node = mountPart(app, dock, 'star', star.build(app.graphicsDevice), paint, false);
    node.setLocalPosition(u, v, 0.15);
    return node;
  });
  return {
    name: 'gameConsole',
    bounds: new BoundingBox(
      new Vec3(...game.at(0, 0.33, 0)),
      new Vec3(...game.size(0.39, 0.39, 0.27)),
    ),
    ...createTwinkle(stars, amount => {
      screen.emissiveIntensity = 1 + 0.6 * amount;
      screen.update();
    }),
  };
};

/** 게임기 둘레에서 반짝일 별의 자리와 크기입니다. */
const STARS = [
  [0.19, 0.27, 0.115],
  [-0.2, 0.18, 0.09],
  [0.23, 0.02, 0.075],
  [-0.09, 0.32, 0.07],
  [-0.21, -0.12, 0.085],
] as const;

/** 네 갈래로 뾰족한 별입니다. 가운데에서 부채꼴로 이어 오목한 자리도 메웁니다. */
const sparkle = (radius: number) =>
  ink([
    [0, 0],
    ...Array.from({ length: 9 }, (_, i): [number, number] => {
      const r = i % 2 ? radius * 0.2 : radius;
      const a = (i * Math.PI) / 4;
      return [r * Math.cos(a), r * Math.sin(a)];
    }),
  ]);

/** 조명에 영향받지 않고 제 색으로 빛나는 재질입니다. */
const glowPaint = (color: string) => {
  const material = new StandardMaterial();
  material.useLighting = false;
  material.diffuse = new Color(0, 0, 0);
  material.emissive = new Color().fromString(color);
  material.emissiveVertexColor = true;
  material.vertexColorGamma = true;
  material.update();
  return material;
};

/** 화면과 상태등처럼 빛나는 부품입니다. 재질은 방을 닫을 때 메시와 함께 버립니다. */
const glow = (app: AppBase, parent: Entity, batch: DeskBatch, name: string, color: string) => {
  const material = glowPaint(color);
  mountPart(app, parent, name, batch.build(app.graphicsDevice), material, false).once(
    'destroy',
    () => material.destroy(),
  );
  return material;
};

const STATUS = { off: '#484231', green: '#84ff89' };

/** 출력 구멍에서 용지가 같은 경사로 빠져나오도록 앞면을 분리합니다. 위쪽 급지대의 종이는 고정합니다. */
const printer = (
  app: AppBase,
  parent: Entity,
  batch: DeskBatch,
  material: Material,
  trayLight: number,
) => {
  const place = pose(fitted(batch, print), [0, 0, 0], [0, 0, 0]);
  place(fillet([0.91, 0.38, 0.623], 0.069), [0, 0.19, 0], IVORY);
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
  fitted(indicator, print).add(panel(0.107, 0.029, 0.014), {
    at: [-0.035, 0.231, 0.341],
    color: '#ffffff',
  });
  const bulb = glow(app, parent, indicator, 'printer-light', STATUS.off);
  const output = deskBatch();
  output.add(panel(...SHEET, 0.009, 0.008), { color: PAPER });
  output.add(panel(...SHEET, 0.009), { color: PAPER, turn: [0, 180, 0] });
  const paper = mountPart(app, parent, 'printout', output.build(app.graphicsDevice), material);
  const front = 0.0085;
  const bounds = new OrientedBox(undefined, new Vec3(SHEET[0] / 2, SHEET[1] / 2, front));
  /** 종이를 들어 올리는 중에도 현재 위치와 기울기를 따라 인쇄면 안쪽을 구분합니다. */
  const isOnPaper = (ray: Ray) => {
    bounds.worldTransform = paper.getWorldTransform();
    return bounds.intersectsRay(ray);
  };
  paper.setLocalScale(...print.size(1, 1, 1));
  const angle = 15;
  const flat = new Quat().setFromEulerAngles(angle - 90, 0, 0);
  const tray = new Vec3();
  const at = new Vec3();
  const turn = new Quat();
  paper.setLocalRotation(flat);
  let brighten: ((value: number) => void) | undefined;
  let last = -1,
    previous: keyof typeof STATUS = 'off';
  /** 종이 위치나 표시등 색이 달라진 경우에만 화면을 다시 그리도록 알립니다. */
  const update = (progress: number, led: keyof typeof STATUS) => {
    if (progress === last && led === previous) return false;
    if (progress !== last) {
      last = progress;
      const feed = 0.34 * progress - 0.11;
      tray.set(
        ...print.at(
          -0.035,
          0.122 - feed * Math.sin(angle * RAD),
          0.342 + feed * Math.cos(angle * RAD),
        ),
      );
      paper.setLocalPosition(tray);
    }
    if (led !== previous) {
      previous = led;
      bulb.emissive = new Color().fromString(STATUS[led]);
      bulb.update();
    }
    return true;
  };
  update(0, 'off');
  /** 뽑은 종이를 배출구에서 들어 올립니다. `lift`가 1이면 카메라 앞에 섭니다. */
  const hold = (lift: number, to: Vec3, facing: Quat) => {
    const t = lift * lift * (3 - 2 * lift);
    paper.setLocalPosition(at.lerp(tray, to, t));
    paper.setLocalRotation(turn.slerp(flat, facing, t));
    brighten?.(trayLight + (HELD_LIGHT - trayLight) * t);
  };
  /** 처음 출력할 때 글을 한 번 인쇄합니다. */
  const write = (note: OfficeNote, requestRender: () => void) => {
    if (brighten) return;
    brighten = printNote(app, paper, SHEET, { color: PAPER, front }, note, requestRender);
    brighten(trayLight);
  };
  return { hold, isOnPaper, update, write };
};

/** 책상 패드, 바인더와 문구류, 게임기와 프린터를 가구의 고정 메시에 이어 붙입니다. */
export const addOfficeProps = (
  app: AppBase,
  parent: Entity,
  batch: DeskBatch,
  material: Material,
  bulbs: Material,
  /** 배출구에 놓인 종이의 밝기입니다. 방의 밝기에 맞춥니다. */
  trayLight = HELD_LIGHT,
) => {
  batch.add(panel(2.29, 0.96, 0.075, 0.016), {
    at: [0, DESK_HEIGHT, 0],
    turn: [-90, 0, 0],
    color: '#627140',
  });
  binder(fitted(batch, OFFICE_PROPS.resume));
  pen(fitted(batch, OFFICE_PROPS.pen));
  const light = deskBatch();
  for (const bulb of [1, 2])
    light.add(ball(0.154, 10), { at: OFFICE_LAMPS[bulb].at, color: '#fff2ba', bulb });
  lamp(fitted(batch, stand), fitted(light, stand));
  const toy = consoleDock(app, parent, fitted(batch, game));
  mountPart(app, parent, 'desk-lights', light.build(app.graphicsDevice), bulbs, false);
  return { ...printer(app, parent, batch, material, trayLight), toy };
};
