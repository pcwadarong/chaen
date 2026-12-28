import { createWallLight } from '@/widgets/gallery-room/model/room-lights';
import type { FrameStyle, RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';

const FACING_LEFT = -Math.PI / 2;
const FACING_INTO_ROOM = Math.PI / 2;
/** 뒷벽 앞의 화분과 의자를 걷어냅니다. 가운데 오토만은 시선보다 낮아 그대로 둡니다. */
const BACK_CLEARANCE = 0.6;
/** 오른쪽 벽 앞에는 가리는 것이 없어, 벽등 아래 화분만 걷어냅니다. */
const RIGHT_CLEARANCE = 1.2;
/** 안쪽 방의 그림은 아치 너머에 있습니다. 아치와 뒷벽까지 걷어내고 안쪽 방의 벤치는 남깁니다. */
const SUB_CLEARANCE = 2;
const FRAME: FrameStyle = {
  align: 'center',
  depth: 0.05,
  hasLight: false,
  mat: 0.06,
  width: 0.034,
};
/** 벽등이 벽에 붙는 자리와 비추는 쪽입니다. */
const WALL_LAMPS: readonly (readonly [position: Point, rotationY: number])[] = [
  [[3.9, 2.58, -1.75], FACING_LEFT],
  [[3.9, 2.58, -0.45], FACING_LEFT],
  [[3.9, 2.58, 0.75], FACING_LEFT],
  [[2.6, 2.2, -5.34], 0],
  [[-2.5, 2.58, -2.6], 0],
  [[-1.2, 2.58, -2.6], 0],
  [[0.2, 2.58, -2.6], 0],
];
/** 창가 긴 의자의 방석 다섯 장입니다. */
const SEAT_CUSHIONS = [-1.31, -0.83, -0.35, 0.13, 0.61];
/** 창밖 그림의 비율입니다. */
const WINDOW_ASPECT = 1344 / 1164;
const WINDOW_WIDTH = 5.8;
const WINDOW_HEIGHT = WINDOW_WIDTH * WINDOW_ASPECT;

/** 창 한가운데입니다. 볕은 멀리서 이 창만 지나 들어옵니다. */
const WINDOW_CENTER = [-3.9, 1.65, -0.35] as const;
const SUN_DISTANCE = 20;

/**
 * 창으로 드는 볕입니다. 해가 있는 쪽으로 멀리 물러나, 창에 꼭 맞는 좁은 원뿔로 비춥니다.
 */
const createSun = (time: 'morning' | 'sunset', direction: readonly [number, number, number]) => {
  const [x, y, z] = WINDOW_CENTER;
  const length = Math.hypot(...direction) / SUN_DISTANCE;

  return {
    angle: 9,
    castsShadow: true,
    hardness: 0.95,
    intensity: 800,
    kind: 'sun',
    position: [x - direction[0] / length, y - direction[1] / length, z - direction[2] / length],
    range: 60,
    target: WINDOW_CENTER,
    time,
  } as const;
};

/**
 * Illustration 관입니다. 블렌더의 (x, y, z)는 (x, z, -y)로 옮겼습니다. 뒷벽 너머 아치 안쪽에 작은 방이 하나 더 있습니다.
 */
export const ILLUSTRATION_ROOM_SPEC = {
  assets: {
    decor: {
      maps: {
        check: { color: true, path: '/textures/illustration_check.v2.webp', repeat: 1 },
      },
      model: '/models/illustration_decor.v5.glb',
    },
    maps: {
      floor: { color: true, path: '/textures/illustration_floor.v2.webp', repeat: 1 },
      /** 그림 그대로는 블렌더 미리보기보다 짙어, 회색 쪽으로 조금 뺍니다. */
      rug: { color: true, path: '/textures/illustration_rug.v3.webp', repeat: 1, soften: 0.3 },
      /** 방석 천의 직조 무늬입니다. 평균 밝기를 1로 맞추는 값은 커머셜과 같습니다. */
      weave: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 1 },
      wood: { color: true, path: '/textures/gallery_wood.v1.webp', repeat: 1 },
    },
    model: '/models/illustration_room.v4.glb',
  },
  /** 왼쪽 벽 창 너머의 풍경입니다. 그림의 지평선이 창턱 바로 위에 오게 세웁니다. */
  backdrop: {
    height: WINDOW_HEIGHT,
    maps: {
      dawn: '/textures/illustration_window_dawn.v2.webp',
      evening: '/textures/illustration_window_evening.v2.webp',
      morning: '/textures/illustration_window_morning.v2.webp',
      sunset: '/textures/illustration_window_sunset.v2.webp',
    },
    position: [-3.9 - 0.8, 1.15 - WINDOW_HEIGHT * 0.28 + WINDOW_HEIGHT / 2, -(0.35 + 1.6)],
    rotationY: FACING_INTO_ROOM,
    width: WINDOW_WIDTH,
  },
  background: '#14151a',
  bounds: { back: -2.6, height: 4.2, left: -3.9, right: 3.9 },
  camera: {
    far: 80,
    fov: 30,
    home: [0, 1, 0.2],
    maxYaw: Math.PI / 6,
    maxZoom: 2.6,
    minZoom: 0.72,
    near: 0.1,
    pitch: (18 * Math.PI) / 180,
  },
  /** 아치 너머 그림 앞에 서면 뒷벽이 가리므로, 방의 벽도 걷어냅니다. */
  cutsRoom: true,
  fade: { y: [2.7, 3.8], z: [2.3, 4.9] },
  /**
   * 버섯 램프의 목과 받침은 금속, 올리브색 방석과 쿠션은 직조 천입니다. 값은 커머셜과 같습니다.
   */
  finishes: {
    metal: { blur: 1.5, sheen: 0.75 },
    paint: { blur: 4, sheen: 0.05 },
    woven: { detail: { map: 'weave', perMeter: 6 } },
  },
  /**
   * 블렌더의 나무 바닥과 같은 식입니다. 무늬를 회갈색과 반씩 섞고 바닥색 x1.45를 곱합니다.
   * 되비침은 커머셜의 0.4배입니다. 0.2에서는 거의 보이지 않았습니다.
   */
  floor: {
    kind: 'tinted',
    map: 'floor',
    sheen: 0.4,
    tileMeters: 3.4,
    tint: 1.45,
    wash: { amount: 0.5, color: [0.62, 0.56, 0.5] },
  },
  frameColor: '#a8683a',
  /** 벽등의 전구입니다. 늘 켜져 있습니다. */
  glows: { sconce_bulb: '#ffe9c4' },
  hall: 'illustration',
  halfExtents: { height: 2.95, width: 4.15 },
  /** 탁자 위 버섯 램프입니다. */
  lamps: {
    lamp: { area: [0.36, 0.4, 0.36], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
  },
  lighting: {
    ambient: 1.05,
    bounce: [0.1, 0.07, 0.044],
    // prettier-ignore
    lights: [
      { angle: 80, color: [1, 0.93, 0.83], intensity: 12, kind: 'key', position: [-3.3, 5.4, 6.2], range: 24, target: [-0.2, 0.4, -0.2] },
      { angle: 130, castsShadow: true, color: [0.9, 0.94, 1], hardness: 0.4, intensity: 5.7, kind: 'ceiling', position: [0, 4.8, 0.45], range: 12, target: [0, 0, 0.45] },
      { angle: 80, color: [0.8, 0.87, 1], intensity: 6.4, kind: 'sky', position: [4.5, 3.2, 5.6], range: 18, target: [-0.4, 0.8, -0.4] },
      createSun('morning', [0.676, -0.643, 0.126]),
      createSun('sunset', [0.953, -0.225, 0.071]),
      { angle: 150, intensity: 2.3, kind: 'window', position: [-3.55, 1.8, -0.35], range: 7, target: [0, 0.6, -0.35] },
      { angle: 90, color: [1, 0.87, 0.7], intensity: 4.8, kind: 'wall', position: [2.2, 2.95, -4.1], range: 3.6, target: [2.2, 0, -4.3] },
      { color: [1, 0.76, 0.48], intensity: 0.3, kind: 'stand', position: [-0.16, 1, 0.62], range: 3 },
      ...WALL_LAMPS.map(([position, rotationY]) => createWallLight(position, rotationY, 1.7)),
    ],
  },
  walk: {
    front: 2.4,
    solids: [
      { halfX: 0.4, halfZ: 1.35, x: -3.5, z: -0.35 },
      { radius: 0.24, x: -3.3, z: -2.2 },
      { radius: 0.3, x: -3.35, z: 1.55 },
      { radius: 0.68, x: -1.1, z: 0.8 },
      { radius: 0.62, x: 0.42, z: 0.62 },
      { radius: 0.6, x: -0.35, z: 0.6 },
    ],
    spawn: { x: 0, z: 2.1 },
  },
  panLimit: { maxX: 2.45, maxZ: 2.6, minX: -2.45, minZ: -1.55 },
  props: [
    { kind: 'lamp', position: [-0.16, 0.6, 0.62] },
    { kind: 'plant', position: [-3.35, 0, 1.55] },
    { kind: 'cushion', position: [2.08, 0.245, -4.65] },
    { kind: 'cushion', position: [2.82, 0.245, -4.65] },
    ...SEAT_CUSHIONS.map(
      z =>
        ({
          kind: 'cushion',
          position: [-3.57, 0.348, z],
          rotationY: FACING_INTO_ROOM,
          scale: [0.643, 0.85, 1.16],
        }) as const,
    ),
    ...WALL_LAMPS.map(
      ([position, rotationY]) => ({ kind: 'sconce', position, rotationY }) as const,
    ),
  ],
  reflectionOrigin: [0, 1.3, 0.4],
  // prettier-ignore
  slots: [
    { id: 'back1', style: FRAME, size: 0.72, position: [-2.5, 1.95, -2.6], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back2', style: FRAME, size: 0.6, position: [-2.5, 1.22, -2.6], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back3', style: FRAME, size: 1.35, position: [-1.2, 1.55, -2.6], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back4', style: FRAME, size: 0.98, position: [0.2, 1.55, -2.6], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'right1', style: FRAME, size: 1, position: [3.9, 1.55, -1.75], rotationY: FACING_LEFT, clearance: RIGHT_CLEARANCE },
    { id: 'right2', style: FRAME, size: 1.25, position: [3.9, 1.6, -0.45], rotationY: FACING_LEFT, clearance: RIGHT_CLEARANCE },
    { id: 'right3', style: FRAME, size: 0.6, position: [3.9, 1.98, 0.75], rotationY: FACING_LEFT, clearance: RIGHT_CLEARANCE },
    { id: 'right4', style: FRAME, size: 0.6, position: [3.9, 1.26, 0.75], rotationY: FACING_LEFT, clearance: RIGHT_CLEARANCE },
    { id: 'sub1', style: FRAME, size: 0.62, position: [2.27, 1.28, -5.34], rotationY: 0, clearance: SUB_CLEARANCE },
    { id: 'sub2', style: FRAME, size: 0.62, position: [2.96, 1.28, -5.34], rotationY: 0, clearance: SUB_CLEARANCE },
  ],
  tints: { cushion: '#8b994b', sconce: '#6c4530' },
  wallsCastShadow: true,
} as const satisfies RoomSpec;
