import type { FrameStyle, RoomLighting, RoomSpec } from '@/widgets/gallery-room/model/room-spec';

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
 * 한 때의 빛 파일입니다. 파일 이름에 때가 들어갑니다.
 * 피규어는 아침의 빛을 점에 담아, 다른 때에는 그 때의 색을 곱합니다.
 */
const createLighting = (
  time: string,
  lamp: number,
  figureTint: readonly [number, number, number],
): RoomLighting => ({
  figureTint,
  lamp,
  light: {
    room: `/textures/commercial_light_room.${time}.v4.webp`,
    props: `/textures/commercial_light_props.${time}.v4.webp`,
    frames: `/textures/commercial_light_frames.${time}.v4.webp`,
    decor: `/textures/commercial_light_decor.${time}.v4.webp`,
  },
});

/**
 * 커머셜 관입니다. 자리는 방 배치 도구에서 정한 값이고, 빛을 이 자리에 맞춰 구웠습니다.
 */
export const COMMERCIAL_ROOM_SPEC = {
  assets: {
    /** 태블릿, 조형물, 책, 피규어 같은 장식입니다. */
    decor: {
      lamp: '/textures/commercial_lamp_decor.v4.webp',
      maps: { figure: { color: true, path: '/textures/commercial_figure.v1.webp' } },
      model: '/models/commercial_decor.v4.glb',
      screen: 'C05_screen',
    },
    lamp: {
      room: '/textures/commercial_lamp_room.v4.webp',
      props: '/textures/commercial_lamp_props.v4.webp',
    },
    /**
     * 명암 무늬입니다. 코듀로이는 UV 3.39m에 1.6m 무늬를, 러그는 폭에 두 번 놓습니다.
     * `gain`은 무늬의 평균 밝기(코듀로이 0.85, 러그 0.63, 점무늬 0.95, 짜임 0.92)를 1로 맞춥니다.
     */
    maps: {
      corduroy: {
        color: false,
        gain: 1.17,
        path: '/textures/commercial_corduroy.v4.webp',
        repeat: 3.39 / 1.6,
      },
      rug: { color: false, gain: 1.6, path: '/textures/commercial_rug.v4.webp', repeat: 2 },
      speckle: {
        color: false,
        gain: 1.05,
        path: '/textures/commercial_speckle.v4.webp',
        repeat: 1,
      },
      tile: { color: false, path: '/textures/commercial_tile.v4.webp', repeat: 1 },
      weave: { color: false, gain: 1.09, path: '/textures/commercial_weave.v4.webp', repeat: 1 },
    },
    model: '/models/commercial_room.v4.glb',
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
   * 칠의 느낌입니다. 크림색 가구는 은은한 윤기, 긴 벤치의 흰 받침은 점무늬와 유약의 윤기,
   * 스탠드 목은 또렷하게 되비치는 금속, 벤치 방석은 짜임 무늬입니다.
   */
  finishes: {
    ceramic: { blur: 2.5, detail: { map: 'speckle', perMeter: 1.5 }, sheen: 0.35 },
    metal: { blur: 1.5, sheen: 0.75 },
    satin: { blur: 3.5, sheen: 0.2 },
    woven: { detail: { map: 'weave', perMeter: 6 } },
  },
  floor: { kind: 'reflective', map: 'tile', tileMeters: 2.18 },
  frameColor: '#f2eee6',
  hall: 'commission',
  halfExtents: { height: 2.95, width: 3.875 },
  id: 'commercial',
  lampRange: 2.2,
  lamps: {
    C07: { area: [0.5, 0.5, 1.4], lamp: 'shelf', off: '#837c72', on: '#efdcb8' },
    C12: { area: [0.32, 0.4, 0.32], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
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
  /** 때마다 따로 구운 빛입니다. 해가 드는 아침과 노을에는 파티션 오른쪽 바닥에 창 모양 볕이 듭니다. */
  lighting: {
    dawn: createLighting('dawn', 0.9, [0.507, 0.496, 0.597]),
    evening: createLighting('evening', 1, [0.351, 0.356, 0.389]),
    morning: createLighting('morning', 0.8, [1, 1, 1]),
    sunset: createLighting('sunset', 0.9, [0.828, 0.662, 0.548]),
  },
  lightRange: 1.45,
  panLimit: { maxX: 2.3, maxZ: 2.6, minX: -2.45, minZ: -1.3 },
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
} as const satisfies RoomSpec;
