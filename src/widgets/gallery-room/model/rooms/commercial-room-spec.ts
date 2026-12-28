import type { FrameStyle, RoomSpec } from '@/widgets/gallery-room/model/room-spec';

const FACING_RIGHT = Math.PI / 2;
const FACING_LEFT = -Math.PI / 2;
/** 파티션과 오른쪽 벽 사이입니다. 벽에 걸린 액자와 조명이 나온 만큼 뺀 값입니다. */
const AISLE_CLEARANCE = 1.4;
const ROOM_CLEARANCE = 4.8;
/** 뒷벽 앞의 탁자와 태블릿이 그림 아래를 가리지 않게 걷어냅니다. */
const BACK_CLEARANCE = 0.45;
const WALL: FrameStyle = { align: 'top', depth: 0.045, hasLight: true, mat: 0.03, width: 0.03 };
const BOARD: FrameStyle = {
  align: 'center',
  depth: 0.045,
  hasLight: false,
  mat: 0.012,
  width: 0.016,
};

/**
 * 커머셜 관입니다. 자리는 방 배치 도구에서 정한 값입니다.
 */
export const COMMERCIAL_ROOM_SPEC = {
  assets: {
    /** 태블릿, 조형물, 책, 피규어 같은 장식입니다. */
    decor: {
      maps: { figure: { color: true, path: '/textures/commercial_figure.v2.webp' } },
      model: '/models/commercial_decor.v6.glb',
      screen: 'C05_screen',
    },
    /**
     * 명암 무늬입니다. 코듀로이는 UV 3.39m에 1.6m 무늬를, 러그는 방석과 같은 짜임을 크게 깝니다.
     * `gain`은 무늬의 평균 밝기(코듀로이 0.85, 짜임 0.92)를 1로 맞춥니다.
     */
    maps: {
      corduroy: {
        color: false,
        gain: 1.17,
        path: '/textures/gallery_corduroy.v1.webp',
        repeat: 3.39 / 1.6,
      },
      rug: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 2.5 },
      tile: { color: false, path: '/textures/gallery_tile.v1.webp', repeat: 1 },
      weave: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 1 },
    },
    model: '/models/commercial_room.v6.glb',
  },
  background: '#14151a',
  bounds: { back: -2.35, height: 4.2, left: -3.84, right: 3.69 },
  camera: {
    far: 80,
    fov: 30,
    home: [-0.175, 0.95, 0.35],
    /** 더 돌리면 카메라가 옆벽 밖으로 나가 방의 뒤편이 보입니다. */
    maxYaw: Math.PI / 6,
    maxZoom: 2.6,
    minZoom: 0.72,
    near: 0.1,
    pitch: (18 * Math.PI) / 180,
  },
  fade: { y: [2.5, 3.6], z: [2.3, 4.9] },
  /** 작은 탁자 위 피규어입니다. */
  figure: {
    height: 0.4,
    map: 'figure',
    /** 피규어의 옆얼굴까지만 돕니다. 더 돌면 조명이 앞을 가립니다. */
    maxYaw: (70 * Math.PI) / 180,
    mesh: 'C13_figure',
    pitch: (9 * Math.PI) / 180,
    position: [-1.562, 0.5285, 0.382],
    rotationY: (14 * Math.PI) / 180,
    width: 0.2,
  },
  /**
   * 칠의 느낌입니다. 크림색 가구와 긴 벤치의 받침은 은은한 윤기, 스탠드 목은 또렷하게 되비치는 금속,
   * 벤치 방석은 짜임 무늬입니다.
   */
  finishes: {
    metal: { blur: 1.5, sheen: 0.75 },
    satin: { blur: 3.5, sheen: 0.2 },
    woven: { detail: { map: 'weave', perMeter: 6 } },
  },
  floor: { kind: 'reflective', map: 'tile', tileMeters: 2.18 },
  frameColor: '#f2eee6',
  hall: 'commission',
  halfExtents: { height: 2.95, width: 3.875 },
  lamps: {
    C07: { area: [0.5, 0.5, 1.4], lamp: 'shelf', off: '#837c72', on: '#efdcb8' },
    lamp: { area: [0.32, 0.4, 0.32], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
  },
  lightBar: {
    colors: { body: '#34373f', glow: '#fff1d6', mount: '#34373f' },
    gap: 0.14,
    /** 판대의 작은 그림 8장은 액자마다 달지 않고, 위에 넓은 조명 하나를 답니다. */
    groups: [
      {
        maxWidth: 1.4,
        ratio: 0.7,
        slots: ['grid1', 'grid2', 'grid3', 'grid4', 'grid5', 'grid6', 'grid7', 'grid8'],
      },
    ],
    maxWidth: 0.8,
    ratio: 0.85,
  },
  /** 해가 드는 아침과 노을에는 파티션 오른쪽 바닥에 창 모양 볕이 듭니다. */
  lighting: {
    ambient: 1,
    bounce: [0.075, 0.07, 0.07],
    // prettier-ignore
    lights: [
      { angle: 80, color: [1, 0.93, 0.83], intensity: 14, kind: 'key', position: [-3.4, 5.4, 6.2], range: 24, target: [-0.3, 0.4, -0.2] },
      { angle: 130, castsShadow: true, color: [0.9, 0.94, 1], hardness: 0.4, intensity: 5.5, kind: 'ceiling', position: [-0.1, 4.8, 0.5], range: 12, target: [-0.1, 0, 0.5] },
      { angle: 80, color: [0.8, 0.87, 1], intensity: 6, kind: 'sky', position: [4.3, 3.2, 5.6], range: 18, target: [-0.4, 0.8, -0.4] },
      { angle: 26, castsShadow: true, hardness: 0.9, intensity: 170, kind: 'sun', panes: [0.5, 0.4], position: [-1.5, 5.2, 9], range: 30, target: [2.6, 0, 1] },
      { color: [1, 0.72, 0.42], intensity: 0.49, kind: 'stand', position: [-1.725, 0.84, 0.255], range: 3 },
      { color: [1, 0.8, 0.5], intensity: 0.4, kind: 'shelf', position: [-3.66, 0.55, -0.1], range: 2.5 },
    ],
    moods: {
      evening: { ambient: { color: [0.195, 0.246, 0.686], level: 0.2 }, wall: 1 },
      morning: { sun: { color: [1, 0.76, 0.479], level: 1.7 } },
    },
    pictures: 7.5,
  },
  walk: {
    front: 2.4,
    nook: { from: 1.7, lookAt: 1.85 },
    solids: [
      { halfX: 0.3, halfZ: 0.85, x: -3.6, z: -0.1 },
      { halfX: 1.37, halfZ: 0.38, x: -1.35, z: -1.05 },
      { halfX: 0.1, halfZ: 1.25, x: 1.56, z: -0.05 },
      { halfX: 0.34, halfZ: 0.82, x: 2.7, z: 1 },
      { radius: 0.32, x: -1.53, z: 0.25 },
      { radius: 0.56, x: -1.1, z: 0.88 },
      { radius: 0.42, x: -0.45, z: 0.68 },
      { radius: 0.44, x: 0.1, z: 0.52 },
      { radius: 0.34, x: 0.47, z: 1.38 },
    ],
    spawn: { x: -0.4, z: 2.1 },
  },
  panLimit: { maxX: 2.3, maxZ: 2.6, minX: -2.45, minZ: -1.3 },
  props: [
    { kind: 'lamp', position: [-1.725, 0.528, 0.255], scale: 0.75 },
    { kind: 'pouf', position: [0.47, 0, 1.38] },
    { kind: 'cushion', position: [2.7, 0.245, 1.32], rotationY: FACING_RIGHT },
    { kind: 'cushion', position: [2.7, 0.245, 0.58], rotationY: FACING_RIGHT },
  ],
  reflectionOrigin: [0, 1.3, 0.4],
  // prettier-ignore
  slots: [
    { id: 'back1', style: WALL, size: 0.96, position: [-2.965, 1.5, -2.35], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back2', style: WALL, size: 0.96, position: [-1.695, 1.5, -2.35], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back3', style: WALL, size: 0.96, position: [-0.425, 1.5, -2.35], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'back4', style: WALL, size: 0.96, position: [0.845, 1.5, -2.35], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'right1', style: WALL, size: 0.96, position: [3.69, 1.5, -1.5], rotationY: FACING_LEFT, clearance: AISLE_CLEARANCE },
    { id: 'right2', style: WALL, size: 0.96, position: [3.69, 1.5, -0.25], rotationY: FACING_LEFT, clearance: AISLE_CLEARANCE },
    { id: 'right3', style: WALL, size: 0.96, position: [3.69, 1.5, 1], rotationY: FACING_LEFT, clearance: AISLE_CLEARANCE },
    { id: 'left1', style: WALL, size: 0.96, position: [-3.84, 1.5, 0.15], rotationY: FACING_RIGHT, clearance: ROOM_CLEARANCE },
    { id: 'left2', style: WALL, size: 0.96, position: [-3.84, 1.5, -1.2], rotationY: FACING_RIGHT, clearance: ROOM_CLEARANCE },
    { id: 'partL1', style: WALL, size: 0.94, position: [1.51, 1.5, -0.62], rotationY: FACING_LEFT, clearance: ROOM_CLEARANCE },
    { id: 'partL2', style: WALL, size: 0.94, position: [1.51, 1.5, 0.52], rotationY: FACING_LEFT, clearance: ROOM_CLEARANCE },
    { id: 'partR1', style: WALL, size: 0.94, position: [1.69, 1.5, 0.52], rotationY: FACING_RIGHT, clearance: AISLE_CLEARANCE },
    { id: 'partR2', style: WALL, size: 0.94, position: [1.69, 1.5, -0.62], rotationY: FACING_RIGHT, clearance: AISLE_CLEARANCE },
    { id: 'grid1', style: BOARD, size: 0.28, position: [2.17, 1.72, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid2', style: BOARD, size: 0.28, position: [2.53, 1.72, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid3', style: BOARD, size: 0.28, position: [2.89, 1.72, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid4', style: BOARD, size: 0.28, position: [3.25, 1.72, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid5', style: BOARD, size: 0.28, position: [2.17, 1.3, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid6', style: BOARD, size: 0.28, position: [2.53, 1.3, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid7', style: BOARD, size: 0.28, position: [2.89, 1.3, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
    { id: 'grid8', style: BOARD, size: 0.28, position: [3.25, 1.3, -2.33], rotationY: 0, clearance: BACK_CLEARANCE },
  ],
  tints: { cushion: '#7e93bd', pouf: '#efe8dc', rug: '#d9d0c4' },
} as const satisfies RoomSpec;
