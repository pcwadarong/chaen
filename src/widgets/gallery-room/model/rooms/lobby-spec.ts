import { fromBlender, type LobbySpec } from '@/widgets/gallery-room/model/lobby';
import type { RoomBackdrop, RoomLighting } from '@/widgets/gallery-room/model/room-spec';

/** 2층 바닥의 높이입니다(블렌더 z). */
const MEZZANINE = 2.55;
/** 2층 뒷벽입니다(블렌더 y). */
const BACK = 3;
/** 홀의 옆벽입니다(블렌더 x). */
const SIDE = 5.3;
/** 아치 문 구멍의 폭과 높이입니다. 키 1.4m 캐릭터가 지나는 크기이고, 문틀은 바깥으로 0.12m쯤 더 나옵니다. */
const DOOR_WIDTH = 1.4;
const DOOR_HEIGHT = 2.4;
/**
 * 문 위 이름판의 높이(블렌더 z)와 글자판의 높이입니다. 문 꼭대기는 z 4.95이고,
 * 그 위 z 5.95에 매달린 벽등이 이름판 자리를 비춥니다.
 */
const LABEL_Z = 5.3;
const LABEL_HEIGHT = 0.42;
/** 간판의 판과 글자 색입니다. */
const PLATE_TEXT = '#f3ebdd';
const FACING_RIGHT = Math.PI / 2;
const FACING_LEFT = -Math.PI / 2;
/** 옆벽의 높이입니다. 창밖 판이 이보다 솟으면 지붕 틈으로 보입니다. */
const WALL_TOP = 7;
/** 매표소는 블렌더에서 z축으로 55도 돌아, 앞(-y)이 카메라 쪽 오른편을 봅니다. 앱에서도 같은 각도로 y축을 돕니다. */
const BOOTH = { rotation: (55 * Math.PI) / 180, x: -4.3, y: -3.6 } as const;

/**
 * 매표소 안의 한 점을 블렌더 좌표로 옮깁니다. 매표소 기준 (x, y, z)이고, 앞이 -y입니다.
 */
const fromBooth = ([x, y, z]: readonly [number, number, number]) =>
  fromBlender([
    BOOTH.x + x * Math.cos(BOOTH.rotation) - y * Math.sin(BOOTH.rotation),
    BOOTH.y + x * Math.sin(BOOTH.rotation) + y * Math.cos(BOOTH.rotation),
    z,
  ]);

/**
 * 높은 창 너머의 풍경입니다. Illustration의 창을 1.3배로 키운 창이라, 판도 그만큼 키우고 같은 자리 관계를 둡니다.
 * 창은 블렌더 y -3.0, 창턱 z 3.9이고, 그림의 지평선이 창턱 바로 위에 오게 세웁니다.
 */
const WINDOW_SCALE = 1.3;
const WINDOW_WIDTH = 5.8 * WINDOW_SCALE;
const WINDOW_HEIGHT = WINDOW_WIDTH * (1344 / 1164);
const WINDOW_BOTTOM = 3.9 + 0.33 * WINDOW_SCALE - WINDOW_HEIGHT * 0.28;

/**
 * 한쪽 옆벽 너머의 창밖 판입니다. 판은 방 안을 봅니다.
 */
const windowBackdrop = (side: -1 | 1): RoomBackdrop => ({
  // 벽 위로 솟지 않게 벽 높이에서 자르고, 그림은 늘이지 않습니다.
  height: WALL_TOP - WINDOW_BOTTOM,
  imageHeight: WINDOW_HEIGHT,
  position: fromBlender([
    side * (SIDE + 0.8 * WINDOW_SCALE),
    -3 + 1.6 * WINDOW_SCALE,
    (WINDOW_BOTTOM + WALL_TOP) / 2,
  ]),
  rotationY: side < 0 ? FACING_RIGHT : FACING_LEFT,
  width: WINDOW_WIDTH,
});

/**
 * 한 때의 빛 파일입니다. 파일 이름에 때가 들어갑니다. 장식이 없어 장식까지 구운 빛은 받지 않습니다.
 */
const createLighting = (time: string, lamp: number): RoomLighting => ({
  lamp,
  light: {
    room: `/textures/lobby_light_room.${time}.v1.webp`,
    props: `/textures/lobby_light_props.${time}.v1.webp`,
  },
  window: `/textures/lobby_window_${time}.v1.webp`,
});

/**
 * 아치 문 하나입니다. 블렌더의 가로 위치를 받습니다.
 */
const door = (hallId: LobbySpec['doors'][number]['hallId'], number: string, x: number) => ({
  bottom: fromBlender([x, BACK, MEZZANINE]),
  hallId,
  height: DOOR_HEIGHT,
  label: {
    color: '#3a2f25',
    height: LABEL_HEIGHT,
    position: fromBlender([x, BACK - 0.02, LABEL_Z]),
    rotationY: 0,
  },
  number,
  width: DOOR_WIDTH,
});

/**
 * 갤러리 로비입니다. 방 파일(로비.json)을 블렌더에서 때마다 구웠습니다. 블렌더 좌표는 `fromBlender`로 옮깁니다.
 * 작품을 걸지 않아 `scene.slots`는 비어 있고, 액자 조명 틀(`light__*`)은 묶음이 없어 쓰지 않습니다.
 */
export const LOBBY_SPEC = {
  background: '#14151a',
  booth: {
    // 아치 틀 1.9 x 2.75, 계산대 깊이 0.55입니다. 누를 자리는 계산대 앞까지 덮습니다.
    center: fromBooth([0, -0.3, 1.375]),
    rotationY: BOOTH.rotation,
    sign: {
      // 구운 흰 간판(1.1 x 0.3) 위에 진한 글자로 씁니다. 매표소 기준 (0, -0.02, 2.28)에서 판 두께만큼 띄웁니다.
      color: '#2b2620',
      height: 0.24,
      position: fromBooth([0, -0.06, 2.28]),
      rotationY: BOOTH.rotation,
      text: 'TICKET',
    },
    size: [1.9, 2.75, 0.62],
  },
  camera: {
    far: 80,
    fov: 40,
    /** 방 파일의 화면 폭(9.2)을 반폭으로 씁니다. 높이는 2층 문과 천장 들보가 함께 들어오게 둡니다. */
    halfExtents: { height: 3.9, width: 9.2 / 2 + 1.6 },
    maxYaw: (8 * Math.PI) / 180,
    near: 0.1,
    pitch: (3 * Math.PI) / 180,
    /** 세로 화면은 가운데를 가까이 보고, 고개를 돌려 매표소와 안내판을 봅니다. */
    portraitMaxYaw: (22 * Math.PI) / 180,
    target: fromBlender([0, -0.4, 3.25]),
  },
  closedDoor: { color: '#3b2e25' },
  doors: [door('illustration', '01', -2.9), door('commission', '02', 0), door('photo', '03', 2.9)],
  id: 'lobby',
  /** 2층 난간(높이 약 0.9m) 너머로 줄이 보이게 기둥을 조금 높입니다. */
  rope: { offset: 0.45, postColor: '#b8975a', postHeight: 1.1, ropeColor: '#8a2232', sag: 0.1 },
  scene: {
    assets: {
      lamp: {
        room: '/textures/lobby_lamp_room.v1.webp',
        props: '/textures/lobby_lamp_props.v1.webp',
      },
      /** `gain`은 명암 무늬의 평균 밝기(점무늬 0.95, 짜임 0.92)를 1로 맞춥니다. */
      maps: {
        rug: { color: true, path: '/textures/lobby_rug.v1.webp', repeat: 1 },
        speckle: { color: false, gain: 1.05, path: '/textures/lobby_speckle.v1.webp', repeat: 1 },
        tile: { color: false, path: '/textures/lobby_tile.v1.webp', repeat: 1 },
        weave: { color: false, gain: 1.09, path: '/textures/lobby_weave.v1.webp', repeat: 1 },
        wood: { color: true, path: '/textures/lobby_wood.v1.webp', repeat: 1 },
      },
      model: '/models/lobby_room.v1.glb',
    },
    backdrop: [windowBackdrop(-1), windowBackdrop(1)],
    background: '#14151a',
    bounds: { back: -BACK, height: 7, left: -SIDE, right: SIDE },
    /** 방 파일이 끝을 덮지 않아, 덮는 구간을 홀 밖 멀리 둡니다. */
    fade: { y: [100, 101], z: [100, 101] },
    /** 커머셜과 같은 칠입니다. */
    finishes: {
      ceramic: { blur: 2.5, detail: { map: 'speckle', perMeter: 1.5 }, sheen: 0.35 },
      metal: { blur: 1.5, sheen: 0.75 },
      woven: { detail: { map: 'weave', perMeter: 6 } },
    },
    floor: { kind: 'reflective', map: 'tile', tileMeters: 2.18 },
    frameColor: '#c08a55',
    /** 늘 켜진 빛입니다. 빛은 방에 구워 두었습니다. */
    glows: { sc_shade: '#ffe4c0', wl_bulb: '#ffe9c4' },
    id: 'lobby',
    lampRange: 2.2,
    /** 매표소의 버섯 램프와 계단 기둥의 둥근 등입니다. 둘 다 빛 텍스처의 R에 구웠습니다. */
    lamps: {
      lampM: { area: [0.4, 0.4, 0.4], lamp: 'stand', off: '#cdc5b9', on: '#ffe6bf' },
      nw_globe: { area: [0.32, 0.32, 0.32], lamp: 'stand', off: '#c9c1b4', on: '#ffe9c4' },
    },
    lighting: {
      dawn: createLighting('dawn', 0.9),
      evening: createLighting('evening', 1),
      morning: createLighting('morning', 0.8),
      sunset: createLighting('sunset', 0.9),
    },
    lightRange: 1.45,
    reflectionOrigin: fromBlender([0, -1, 1.3]),
    slots: [],
  },
  shell: {
    back: -BACK,
    height: 7,
    mezzanine: { front: -1, height: MEZZANINE },
    stairs: { front: 3.35, width: 3 },
    width: SIDE * 2,
  },
  /** 2층 앞 끝 아래의 안내판입니다. 판(1.0 x 0.66)의 가운데에 씁니다. */
  sign: {
    // 구운 짙은 판 위에 밝은 글자로 씁니다.
    color: PLATE_TEXT,
    height: 0.22,
    position: fromBlender([3.05, 0.98 - 0.03, 1.25 + 0.33]),
    rotationY: 0,
    text: 'Galleries 01–03 ↑',
  },
} as const satisfies LobbySpec;
