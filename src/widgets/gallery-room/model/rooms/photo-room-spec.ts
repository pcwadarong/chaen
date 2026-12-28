import { createWallLight } from '@/widgets/gallery-room/model/room-lights';
import type { FrameStyle, RoomSlot, RoomSpec } from '@/widgets/gallery-room/model/room-spec';

const FACING_RIGHT = Math.PI / 2;
const FACING_LEFT = -Math.PI / 2;
/** 벽에 걸린 액자입니다. */
const FRAME: FrameStyle = {
  align: 'center',
  depth: 0.04,
  hasLight: false,
  mat: 0.075,
  width: 0.018,
};
/** 사진 벽의 인화지입니다. 틀 없이 흰 여백만 둡니다. */
const PRINT: FrameStyle = {
  align: 'center',
  depth: 0.008,
  hasLight: false,
  mat: 0.013,
  width: 0.002,
};
/** 빛 상자에 끼운 필름입니다. 뒤에서 오는 따뜻한 빛으로 비치고, 상자의 조명을 끄면 어두워집니다. */
const FILM: FrameStyle = {
  align: 'center',
  backlit: { color: '#ffe2bd', lamp: 'shelf' },
  depth: 0,
  hasLight: false,
  mat: 0,
  width: 0,
};
/** 왼쪽 벽 앞 수납장의 스탠드는 그림보다 낮아 그대로 두고, 그 앞의 것만 걷어냅니다. */
const LEFT_CLEARANCE = 0.6;
/** 오른쪽 벽 앞의 화분 잎이 그림 아래 글을 가려 걷어냅니다. 벽에서 0.18m 나온 벽등은 남깁니다. */
const RIGHT_CLEARANCE = 0.22;
/** 사진 벽 앞의 탁자는 시선보다 낮아, 벽 가까이의 것만 걷어냅니다. */
const PRINT_CLEARANCE = 0.6;
/** 빛 상자 바로 앞의 필름 수레가 아래를 가려 걷어냅니다. */
const FILM_CLEARANCE = 0.3;

const BACK_WALL = -2.45;
/** 벽등이 벽에 붙는 자리, 비추는 쪽, 밝기, 색입니다. 빛 상자 위의 등만 더 따뜻합니다. */
const WALL_LAMPS: readonly Parameters<typeof createWallLight>[] = [
  [[-2.3, 2.62, BACK_WALL], 0, 1.9],
  [[-0.85, 2.62, BACK_WALL], 0, 1.9],
  [[0.6, 2.62, BACK_WALL], 0, 1.9],
  [[2.72, 2.62, BACK_WALL], 0, 2.5, [1, 0.74, 0.48]],
  [[-3.8, 2.62, -1.15], FACING_RIGHT, 1.9],
  [[-3.8, 2.62, 0.05], FACING_RIGHT, 1.9],
  [[3.8, 2.62, -0.7], FACING_LEFT, 1.9],
];
/** 빛 상자의 뒤판 바로 앞입니다. */
const FILM_DEPTH = -2.4;
/** 빛 상자 칸의 비율입니다. 필름은 칸을 꽉 채웁니다. */
const FILM_ASPECT = 0.41 / 0.335;
/** 장식에 입히는 사진입니다. 모델의 사진 자리를 꽉 채우고, 틀과 그림자는 모델의 것을 씁니다. */
const SNAP: FrameStyle = { align: 'center', depth: 0, hasLight: false, mat: 0, width: 0 };
/** 작은 사진이라 가까이 다가가며, 바로 앞의 소품만 걷어냅니다. */
const SNAP_CLEARANCE = 0.25;
/** 오른쪽 벽 선반의 포토북은 뒤로 12도 기대 있어, 조금 위에서 봅니다. */
const LEDGE_PITCH = Math.asin(0.2079);

/**
 * 장식 모델의 사진 한 장입니다. 자리는 내보낸 사진의 가운데, 방향은 사진이 보는 쪽입니다.
 */
const snap = (
  id: string,
  surface: string,
  [width, height]: readonly [number, number],
  position: readonly [number, number, number],
  [rotationY, pitch]: readonly [number, number],
  clearance = SNAP_CLEARANCE,
): RoomSlot => ({
  aspect: width / height,
  clearance,
  id,
  pitch,
  position,
  rotationY,
  size: Math.max(width, height),
  style: SNAP,
  surface,
});

/**
 * 사진 벽의 칸 하나입니다. 가로 위치와 높이를 받습니다.
 */
const print = (id: string, size: number, x: number, y: number): RoomSlot => ({
  clearance: PRINT_CLEARANCE,
  id,
  position: [x, y, BACK_WALL],
  rotationY: 0,
  size,
  style: PRINT,
});

/**
 * 빛 상자의 필름 한 장입니다.
 */
const film = (id: string, y: number): RoomSlot => ({
  aspect: FILM_ASPECT,
  clearance: FILM_CLEARANCE,
  id,
  position: [2.72, y, FILM_DEPTH],
  rotationY: 0,
  size: 0.41,
  style: FILM,
});

/**
 * 사진관입니다. 블렌더의 (x, y, z)는 (x, z, -y)로 옮겼습니다.
 * 필름은 방의 조명을 받지 않고 빛 상자에서 제 빛을 냅니다.
 */
export const PHOTO_ROOM_SPEC = {
  assets: {
    decor: {
      maps: { wood: { color: true, path: '/textures/gallery_wood.v1.webp', repeat: 1 } },
      model: '/models/photo_decor.v6.glb',
    },
    /** `gain`은 코듀로이의 평균 밝기(0.85)를 1로 맞춥니다. */
    maps: {
      corduroy: {
        color: false,
        gain: 1.17,
        path: '/textures/gallery_corduroy.v1.webp',
        repeat: 3.39 / 1.6,
      },
      tile: { color: false, path: '/textures/gallery_tile.v1.webp', repeat: 1 },
      wood: { color: true, path: '/textures/gallery_wood.v1.webp', repeat: 1 },
    },
    model: '/models/photo_room.v5.glb',
  },
  background: '#14151a',
  bounds: { back: BACK_WALL, height: 4.2, left: -3.8, right: 3.8 },
  camera: {
    far: 80,
    fov: 30,
    home: [0, 1, 0.15],
    maxYaw: Math.PI / 6,
    maxZoom: 2.6,
    minZoom: 0.72,
    near: 0.1,
    pitch: (18 * Math.PI) / 180,
  },
  fade: { y: [2.6, 3.7], z: [2.3, 4.9] },
  /** 램프의 받침은 다른 방과 같은 금속이고, 수납장과 수레는 은은한 윤기를 냅니다. */
  finishes: { metal: { blur: 1.5, sheen: 0.75 }, paint: { blur: 4, sheen: 0.05 } },
  floor: { kind: 'reflective', map: 'tile', tileMeters: 2.18 },
  frameColor: '#c08a55',
  /** 벽등의 전구입니다. 늘 켜져 있습니다. */
  glows: { sconce_bulb: '#ffe9c4' },
  hall: 'photo',
  halfExtents: { height: 2.95, width: 4.15 },
  /** 수납장 위 스탠드와 빛 상자입니다. 빛 상자는 필름보다 뒤에만 누를 자리를 둡니다. */
  lamps: {
    fb_back: { area: [0.66, 1.18, 0.04], lamp: 'shelf', off: '#6f6253', on: '#ffd6a0' },
    lamp: { area: [0.3, 0.3, 0.3], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
  },
  lighting: {
    ambient: 0.95,
    bounce: [0.14, 0.11, 0.072],
    // prettier-ignore
    lights: [
      { angle: 80, color: [1, 0.93, 0.83], intensity: 13.3, kind: 'key', position: [-3.3, 5.4, 6.2], range: 24, target: [-0.2, 0.4, -0.2] },
      { angle: 130, castsShadow: true, color: [0.9, 0.94, 1], hardness: 0.4, intensity: 5.2, kind: 'ceiling', position: [0, 4.8, 0.6], range: 12, target: [0, 0, 0.6] },
      { angle: 80, color: [0.8, 0.87, 1], intensity: 5.8, kind: 'sky', position: [4.4, 3.2, 5.6], range: 18, target: [-0.4, 0.8, -0.4] },
      { angle: 28, castsShadow: true, hardness: 0.9, intensity: 220, kind: 'sun', panes: [0.5, 0.4], position: [-3.2, 5.2, 8.5], range: 30, target: [0.6, 0.2, -0.9] },
      { color: [1, 0.78, 0.52], intensity: 0.27, kind: 'stand', position: [-3.5, 1, -0.28], range: 3 },
      { angle: 150, color: [1, 0.66, 0.34], intensity: 0.5, kind: 'shelf', position: [2.72, 1.62, -2.33], range: 3, target: [2.72, 1.4, 0] },
      ...WALL_LAMPS.map(lamp => createWallLight(...lamp)),
    ],
  },
  walk: {
    front: 2.4,
    solids: [
      { halfX: 0.36, halfZ: 1.08, x: -3.45, z: -0.05 },
      { halfX: 1.42, halfZ: 0.27, x: -0.38, z: 0.55 },
      { halfX: 0.54, halfZ: 0.38, x: 2.74, z: -1.95 },
      { radius: 0.28, x: 3.35, z: -0.45 },
      { radius: 0.36, x: 2.55, z: 1 },
    ],
    spawn: { x: 0, z: 1.9 },
  },
  panLimit: { maxX: 2.4, maxZ: 2.6, minX: -2.4, minZ: -1.4 },
  props: [
    { kind: 'lamp', position: [-3.5, 0.6, -0.28], scale: 0.85 },
    { kind: 'plant', position: [3.35, 0, -0.45], rotationY: 1.2, scale: 0.846 },
    { kind: 'pouf', position: [2.55, 0, 1] },
    ...WALL_LAMPS.map(
      ([position, rotationY]) => ({ kind: 'sconce', position, rotationY }) as const,
    ),
  ],
  reflectionOrigin: [0, 1.3, 0.4],
  /**
   * 순서가 관리자 전개도의 자리 순서(HALL_SLOT_IDS.photo)와 같습니다.
   * 맨 뒤의 일곱 자리는 장식 모델의 작은 사진(수납장 위 액자, 오른쪽 벽 선반의 포토북)입니다.
   */
  // prettier-ignore
  slots: [
    { id: 'left1', style: FRAME, size: 1.3, position: [-3.8, 1.6, 0.05], rotationY: FACING_RIGHT, clearance: LEFT_CLEARANCE },
    { id: 'left2', style: FRAME, size: 0.82, position: [-3.8, 2.04, -1.2], rotationY: FACING_RIGHT, clearance: LEFT_CLEARANCE },
    { id: 'left3', style: FRAME, size: 0.82, position: [-3.8, 1.16, -1.2], rotationY: FACING_RIGHT, clearance: LEFT_CLEARANCE },
    { id: 'right1', style: FRAME, size: 1.25, position: [3.8, 1.62, -0.7], rotationY: FACING_LEFT, clearance: RIGHT_CLEARANCE },
    film('film1', 1.967),
    film('film2', 1.612),
    film('film3', 1.257),
    print('wall1', 0.37, -2.95, 2.217),
    print('wall2', 0.28, -2.493, 2.249),
    print('wall3', 0.3, -2.15, 2.173),
    print('wall4', 0.35, -1.681, 2.243),
    print('wall5', 0.33, -1.264, 2.231),
    print('wall6', 0.31, -0.881, 2.206),
    print('wall7', 0.37, -0.425, 2.212),
    print('wall8', 0.37, -0.012, 2.242),
    print('wall9', 0.28, 0.388, 2.189),
    print('wall10', 0.3, 0.868, 2.21),
    print('wall11', 0.35, 1.237, 2.227),
    print('wall12', 0.33, -2.925, 1.766),
    print('wall13', 0.31, -2.556, 1.791),
    print('wall14', 0.37, -2.11, 1.788),
    print('wall15', 0.37, -1.686, 1.806),
    print('wall16', 0.28, -1.32, 1.739),
    print('wall17', 0.3, -0.826, 1.837),
    print('wall18', 0.35, -0.427, 1.789),
    print('wall19', 0.33, -0.032, 1.782),
    print('wall20', 0.31, 0.443, 1.792),
    print('wall21', 0.37, 0.828, 1.811),
    print('wall22', 0.37, 1.248, 1.779),
    print('wall23', 0.28, -2.963, 1.378),
    print('wall24', 0.3, -2.552, 1.404),
    print('wall25', 0.35, -2.095, 1.339),
    print('wall26', 0.33, -1.709, 1.375),
    print('wall27', 0.31, -1.269, 1.387),
    print('wall28', 0.37, -0.846, 1.374),
    print('wall29', 0.37, -0.435, 1.35),
    print('wall30', 0.28, 0.02, 1.425),
    print('wall31', 0.3, 0.418, 1.353),
    print('wall32', 0.35, 0.817, 1.363),
    print('wall33', 0.33, 1.274, 1.368),
    print('wall34', 0.31, -2.982, 0.913),
    print('wall35', 0.37, -2.526, 0.943),
    print('wall36', 0.37, -2.111, 0.927),
    print('wall37', 0.28, -1.717, 0.962),
    print('wall38', 0.3, -1.231, 0.883),
    print('wall39', 0.35, -0.862, 0.952),
    print('wall40', 0.33, -0.429, 0.942),
    print('wall41', 0.31, 0.015, 0.917),
    print('wall42', 0.37, 0.405, 0.922),
    print('wall43', 0.37, 0.833, 0.952),
    print('wall44', 0.28, 1.259, 0.902),
    snap('desk1', 'snap__tableframe', [0.24, 0.17], [-3.4406, 0.7321, -0.7097], [Math.atan2(0.8603, 0.4574), Math.asin(0.225)]),
    snap('ledge1', 'snap__book00', [0.1584, 0.153], [3.7158, 1.6518, 0.6572], [FACING_LEFT, LEDGE_PITCH]),
    snap('ledge2', 'snap__book01', [0.1584, 0.153], [3.7158, 1.6518, 0.9572], [FACING_LEFT, LEDGE_PITCH]),
    snap('ledge3', 'snap__book02', [0.1584, 0.153], [3.7158, 1.6518, 1.2572], [FACING_LEFT, LEDGE_PITCH]),
    snap('ledge4', 'snap__book10', [0.1584, 0.153], [3.7158, 1.1918, 0.6572], [FACING_LEFT, LEDGE_PITCH]),
    snap('ledge5', 'snap__book11', [0.1584, 0.153], [3.7158, 1.1918, 0.9572], [FACING_LEFT, LEDGE_PITCH]),
    snap('ledge6', 'snap__book12', [0.1584, 0.153], [3.7158, 1.1918, 1.2572], [FACING_LEFT, LEDGE_PITCH]),
  ],
  tints: { pouf: '#d9a02e', sconce: '#303838' },
} as const satisfies RoomSpec;
