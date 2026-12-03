import type { FrameStyle, RoomLighting, RoomSpec } from '@/widgets/gallery-room/model/room-spec';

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
/** 창밖 그림의 비율입니다. */
const WINDOW_ASPECT = 1344 / 1164;
const WINDOW_WIDTH = 5.8;
const WINDOW_HEIGHT = WINDOW_WIDTH * WINDOW_ASPECT;

/**
 * 한 때의 빛 파일입니다. 파일 이름에 때가 들어갑니다.
 */
const createLighting = (time: string, lamp: number): RoomLighting => ({
  lamp,
  light: {
    room: `/textures/illustration_light_room.${time}.v2.webp`,
    props: `/textures/illustration_light_props.${time}.v2.webp`,
    frames: `/textures/illustration_light_frames.${time}.v2.webp`,
    decor: `/textures/illustration_light_decor.${time}.v2.webp`,
  },
  window: `/textures/illustration_window_${time}.v2.webp`,
});

/**
 * Illustration 관입니다. 배치 도구의 방을 블렌더에서 때마다 따로 구웠습니다.
 * 블렌더의 (x, y, z)는 (x, z, -y)로 옮겼습니다. 뒷벽 너머 아치 안쪽에 작은 방이 하나 더 있습니다.
 */
export const ILLUSTRATION_ROOM_SPEC = {
  assets: {
    decor: {
      lamp: '/textures/illustration_lamp_decor.v2.webp',
      maps: {
        check: { color: true, path: '/textures/illustration_check.v2.webp', repeat: 1 },
        leafA: { color: true, path: '/textures/illustration_leafA.v2.webp', repeat: 1 },
      },
      model: '/models/illustration_decor.v2.glb',
    },
    lamp: {
      room: '/textures/illustration_lamp_room.v2.webp',
      props: '/textures/illustration_lamp_props.v2.webp',
    },
    maps: {
      floor: { color: true, path: '/textures/illustration_floor.v2.webp', repeat: 1 },
      /** 그림 그대로는 블렌더 미리보기보다 짙어, 회색 쪽으로 조금 뺍니다. */
      rug: { color: true, path: '/textures/illustration_rug.v2.webp', repeat: 1, soften: 0.3 },
      /** 방석 천의 직조 무늬입니다. 평균 밝기를 1로 맞추는 값은 커머셜과 같습니다. */
      weave: { color: false, gain: 1.09, path: '/textures/illustration_weave.v2.webp', repeat: 1 },
      wood: { color: true, path: '/textures/illustration_wood.v2.webp', repeat: 1 },
    },
    model: '/models/illustration_room.v2.glb',
  },
  /** 왼쪽 벽 창 너머의 풍경입니다. 그림의 지평선이 창턱 바로 위에 오게 세웁니다. */
  backdrop: {
    height: WINDOW_HEIGHT,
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
   * 천 무늬는 둥근 방석의 빛 그림 이음매도 덜 보이게 합니다.
   */
  finishes: {
    metal: { blur: 1.5, sheen: 0.75 },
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
  /** 벽등의 전구입니다. 빛은 방에 구워 두었고, 전구는 늘 켜져 있습니다. */
  glows: { wl_bulb: '#ffe9c4' },
  hall: 'illustration',
  halfExtents: { height: 2.95, width: 4.15 },
  id: 'illustration',
  lampRange: 2.2,
  /** 탁자 위 버섯 램프입니다. 빛 텍스처의 R에 구웠습니다. */
  lamps: {
    lampM: { area: [0.36, 0.4, 0.36], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
  },
  lighting: {
    dawn: createLighting('dawn', 0.9),
    evening: createLighting('evening', 1),
    morning: createLighting('morning', 0.8),
    sunset: createLighting('sunset', 0.9),
  },
  lightRange: 1.45,
  panLimit: { maxX: 2.45, maxZ: 2.6, minX: -2.45, minZ: -1.55 },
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
} as const satisfies RoomSpec;
