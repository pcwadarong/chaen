import type { LobbyDoor, LobbySpec } from '@/widgets/gallery-room/model/lobby';
import { createWallLight } from '@/widgets/gallery-room/model/room-lights';
import type { RoomBackdrop, RoomLight, RoomSolid } from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';

/** 2층 바닥의 높이와 뒷벽, 옆벽의 자리입니다. */
const MEZZANINE = 2.55;
const BACK = -3;
const SIDE = 5.3;
/** 옆벽 창의 한가운데입니다. */
const WINDOW = { y: 5, z: 3 } as const;
/** 볕이 시작하는 먼 곳까지의 거리입니다. */
const SUN_DISTANCE = 22;
/** 창밖 그림의 비율입니다. */
const WINDOW_ASPECT = 1344 / 1164;
const BACKDROP_WIDTH = 7.6;
/** 둥근 등과 벽등의 색입니다. */
const LAMP_COLOR = [1, 0.74, 0.44] as const;

/** 걸어서 지나갈 수 없는 것입니다. */
const SOLIDS: readonly RoomSolid[] = [
  // 계단의 난간과, 위아래 끝의 기둥입니다.
  ...[-1, 1].flatMap((side): RoomSolid[] => [
    { halfX: 0.14, halfZ: 2.2, x: side * 1.67, z: 1.2 },
    { radius: 0.22, x: side * 1.67, z: 3.32 },
    { radius: 0.22, x: side * 1.67, z: -0.98 },
    // 1층에서는 뒷벽, 2층에서는 난간입니다.
    { halfX: 1.9, halfZ: 0.1, x: side * 3.52, z: -1.02 },
  ]),
  // 매표소와, 매표소 뒤의 벽입니다.
  { halfX: 1.56, halfZ: 1.07, rotationY: 0.96, x: -4.74, z: 3.58 },
  { halfX: 0.9, halfZ: 0.1, x: -4.42, z: 2.48 },
  // 화분 둘, 모금함, 긴 의자입니다.
  { radius: 0.4, x: -2.68, z: -0.12 },
  { radius: 0.4, x: 4.36, z: -0.08 },
  { halfX: 0.3, halfZ: 0.26, x: 3, z: -0.45 },
  { halfX: 0.4, halfZ: 0.92, x: 4.9, z: 2.6 },
];

/** 아치 문 하나입니다. 가로 자리만 다릅니다. */
const door = (hallId: LobbyDoor['hallId'], x: number): LobbyDoor => ({
  hallId,
  label: [x, MEZZANINE + 2.82, BACK + 0.165],
  pick: { max: [x + 0.95, MEZZANINE + 3.05, BACK + 0.6], min: [x - 0.95, MEZZANINE, BACK - 0.1] },
});

/** 한쪽 창밖에 세우는 판입니다. 그림의 지평선이 창턱 바로 위에 오게 세웁니다. */
const windowPanel = (side: -1 | 1): RoomBackdrop => ({
  height: BACKDROP_WIDTH * WINDOW_ASPECT,
  position: [side * (SIDE + 0.45), 6, 1.4],
  rotationY: -side * (Math.PI / 2),
  width: BACKDROP_WIDTH,
});

/** 한쪽 창으로 드는 볕입니다. 창 셋에 맞는 좁은 원뿔로 멀리서 비춥니다. */
const createSun = (time: 'morning' | 'sunset', side: -1 | 1, direction: Point): RoomLight => {
  const target: Point = [side * SIDE, WINDOW.y, WINDOW.z];
  const length = Math.hypot(...direction) / SUN_DISTANCE;

  return {
    angle: 13,
    castsShadow: true,
    hardness: 0.95,
    intensity: 2600,
    kind: 'sun',
    position: [
      target[0] - direction[0] / length,
      target[1] - direction[1] / length,
      target[2] - direction[2] / length,
    ],
    range: 60,
    target,
    time,
  };
};

/** 둥근 등과 램프처럼 사방으로 퍼지는 작은 빛입니다. */
const createGlobe = (position: Point, intensity: number, range: number): RoomLight => ({
  color: LAMP_COLOR,
  intensity,
  kind: 'wall',
  position,
  range,
});

/**
 * 갤러리 로비입니다. 블렌더의 (x, y, z)는 (x, z, -y)로 옮겼습니다.
 */
export const LOBBY_SPEC = {
  assets: {
    maps: {
      grain: { color: false, path: '/textures/lobby_grain.v1.webp', repeat: 1 },
      tile: { color: false, path: '/textures/gallery_tile.v1.webp', repeat: 1 },
      weave: { color: false, gain: 1.09, path: '/textures/gallery_weave.v1.webp', repeat: 1 },
    },
    model: '/models/lobby.v2.glb',
  },
  backdrop: {
    maps: {
      dawn: '/textures/illustration_window_dawn.v2.webp',
      evening: '/textures/illustration_window_evening.v2.webp',
      morning: '/textures/illustration_window_morning.v2.webp',
      sunset: '/textures/illustration_window_sunset.v2.webp',
    },
    panels: [windowPanel(-1), windowPanel(1)],
  },
  background: '#14151a',
  /** 매표소는 비스듬히 서 있어, 계산대까지 덮는 상자로 누릅니다. */
  booth: {
    pick: { max: [-2.9, 3, 5.3], min: [-SIDE, 0, 2.5] },
    stand: { x: -3.62, z: 4.37 },
  },
  bounds: { back: BACK, height: 7.2, left: -SIDE, right: SIDE },
  camera: {
    far: 80,
    fov: { landscape: 40, portrait: 58 },
    halfExtents: { height: 4.8, width: 7.4 },
    maxYaw: { landscape: (10 * Math.PI) / 180, portrait: (26 * Math.PI) / 180 },
    near: 0.2,
    pitch: (2.6 * Math.PI) / 180,
    target: [0, 3, 0.4],
    walk: {
      distance: 7.4,
      fov: { landscape: 40, portrait: 50 },
      maxX: 4.2,
      maxYaw: (35 * Math.PI) / 180,
      pitch: (11 * Math.PI) / 180,
    },
  },
  doors: [door('illustration', -2.9), door('commission', 0), door('photo', 2.9)],
  finishes: {
    leaf: { blur: 4, sheen: 0.06 },
    metal: { blur: 1.5, sheen: 0.7 },
    paint: { blur: 4, sheen: 0.05 },
    stone: { blur: 4, sheen: 0.06 },
    woven: { detail: { map: 'weave', perMeter: 6 } },
  },
  floor: { color: '#d3a479', tileMeters: 1.6 },
  glows: {
    door: { closed: '#3a3029', locked: '#e0aa62' },
    globe: '#ffeccb',
    hall: '#ffd89a',
    shade: '#ffe3ad',
  },
  ground: [0.3, 0.22, 0.15],
  label: { color: '#4a2a18', height: 0.2, width: 1.56 },
  lighting: {
    ambient: 1.1,
    bounce: [0.17, 0.105, 0.06],
    // prettier-ignore
    lights: [
      { angle: 80, color: [1, 0.9, 0.76], intensity: 46, kind: 'key', position: [0, 6.4, 11.5], range: 40, target: [0, 2.2, -1] },
      { angle: 130, castsShadow: true, color: [1, 0.92, 0.8], hardness: 0.3, intensity: 10, kind: 'ceiling', position: [0, 6.5, 2.4], range: 20, target: [0, 0, 2.4] },
      createSun('morning', 1, [-7.4, -4.6, 0.6]),
      createSun('sunset', -1, [7.4, -3.4, -0.4]),
      { angle: 150, intensity: 4, kind: 'window', position: [4.9, 5, 3], range: 11, target: [0, 1, 3] },
      { angle: 150, intensity: 4, kind: 'window', position: [-4.9, 5, 3], range: 11, target: [0, 1, 3] },
      createGlobe([0, 5.3, 0.6], 5, 9),
      createGlobe([-1.67, 1.75, 3.7], 0.8, 3.4),
      createGlobe([1.67, 1.75, 3.7], 0.8, 3.4),
      createGlobe([-1.67, 4.35, -0.6], 0.8, 3.4),
      createGlobe([1.67, 4.35, -0.6], 0.8, 3.4),
      createGlobe([-3.75, 1.35, 3], 0.28, 1.8),
      createGlobe([-4.55, 1.72, 3.44], 0.3, 1.5),
      createWallLight([-1.45, 4.3, BACK], 0, 2.2),
      createWallLight([1.45, 4.3, BACK], 0, 2.2),
      createWallLight([SIDE, 1.95, 1.25], -Math.PI / 2, 1.8),
      createWallLight([SIDE, 1.95, 3.95], -Math.PI / 2, 1.8),
    ],
    /** 밤에는 파란 하늘빛을 줄이고 등을 키워, 등불 켜진 홀처럼 따뜻하게 둡니다. */
    moods: {
      dawn: { ambient: { color: [0.72, 0.6, 0.78], level: 0.6 }, wall: 0.7 },
      evening: { ambient: { color: [0.5, 0.4, 0.48], level: 0.42 }, wall: 1.5 },
    },
  },
  reflectionOrigin: [0, 1.6, 4.5],
  shine: 0.3,
  sky: [0.34, 0.31, 0.28],
  walk: {
    exit: 5.8,
    front: 6.6,
    rope: { halfX: 0.85, halfZ: 0.3, z: BACK + 0.3 },
    solids: SOLIDS,
    spawn: { x: 0, z: 4.3 },
    stairs: { foot: 3.24, halfWidth: 1.62, rise: MEZZANINE / 16, run: 0.265, top: -1 },
  },
} as const satisfies LobbySpec;
