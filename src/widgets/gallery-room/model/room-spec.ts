import type { PlacedHallId } from '@/entities/gallery/model/hall-walls';

type Vector3Tuple = readonly [x: number, y: number, z: number];

/** 액자의 모양입니다. 같은 모양의 자리끼리 나눠 씁니다. */
export type FrameStyle = {
  /** 큰 그림은 위쪽 선을 맞춰 걸고, 판대의 작은 그림은 가운데를 맞춥니다. */
  align: 'center' | 'top';
  /**
   * 뒤에서 빛을 받는 필름처럼, 구운 빛 대신 이 색으로 제 빛을 냅니다. 그림자를 드리우지 않고,
   * `lamp`가 있으면 그 조명을 끌 때 함께 어두워집니다.
   */
  backlit?: { color: string; lamp?: RoomLamp };
  depth: number;
  hasLight: boolean;
  mat: number;
  /** 액자 틀의 폭입니다. */
  width: number;
};

/**
 * 자리가 빛을 읽는 구운 칸입니다. 여러 자리가 큰 판 하나에 구운 빛을 나눠 읽을 때 씁니다.
 * `panel`은 그 판의 크기와, 판의 가운데에서 이 자리의 가운데까지의 거리(오른쪽, 위)입니다.
 */
export type RoomSlotLight = {
  cell: number;
  panel?: { height: number; offset: readonly [x: number, y: number]; width: number };
};

export type RoomSlot = {
  /** 작품의 비율과 상관없이 이 비율(가로/세로)의 칸을 채웁니다. 작품은 잘라서 칸에 맞춥니다. */
  aspect?: number;
  /** 그림 앞에 비어 있는 거리입니다. 카메라가 이보다 물러나면 그 사이에 있는 것을 걷어냅니다. */
  clearance: number;
  id: string;
  /** 빛을 읽는 구운 칸입니다. 없으면 자리의 순서대로 하나씩 구운 칸을 읽습니다. */
  light?: RoomSlotLight;
  /** 다가갈 때 내려다보는 각도입니다. 탁자에 눕혀 둔 사진처럼 위를 보는 자리에 씁니다. 없으면 정면에서 봅니다. */
  pitch?: number;
  /** 자리의 한가운데입니다. 벽에 닿는 면에 있습니다. */
  position: Vector3Tuple;
  rotationY: number;
  /** 액자의 긴 변입니다. 짧은 변은 작품의 비율을 따릅니다. */
  size: number;
  style: FrameStyle;
  /**
   * 액자를 새로 걸지 않고, 장식 모델의 이 이름의 메시에 작품을 입힙니다. 메시의 첫 UV가 사진의 자리이고
   * 두 번째 UV가 그 메시의 구운 빛입니다. 작품이 없으면 모델에 칠해 둔 그대로 둡니다.
   */
  surface?: string;
};

/** 벽의 안쪽 면입니다. 앞쪽은 어둠 속으로 이어집니다. */
export type RoomBounds = { back: number; height: number; left: number; right: number };

export type RoomCamera = {
  far: number;
  fov: number;
  /** 방 전체를 볼 때 바라보는 바닥의 한 점입니다. */
  home: Vector3Tuple;
  /** 좌우로 돌릴 수 있는 각도입니다. */
  maxYaw: number;
  maxZoom: number;
  minZoom: number;
  near: number;
  /** 방 전체를 내려다보는 각도입니다. */
  pitch: number;
};

/** 끌어서 옮길 수 있는 바닥의 범위입니다. */
export type RoomPanLimit = { maxX: number; maxZ: number; minX: number; minZ: number };

/** 눌러서 다가가 볼 수 있는 작은 물건입니다. 서 있는 바닥의 가운데, 바라보는 방향, 키입니다. */
export type RoomFigure = {
  height: number;
  /** 장식의 그림 중 피규어에 입힐 것입니다. */
  map: string;
  /** 둘러볼 때 돌 수 있는 각도입니다. */
  maxYaw: number;
  /** 장식 모델에서 피규어 메시의 이름입니다. */
  mesh: string;
  pitch: number;
  position: Vector3Tuple;
  rotationY: number;
  width: number;
};

/**
 * 켜고 끄는 조명입니다. 빛 텍스처의 R은 스탠드, G는 선반에 구웠습니다.
 */
export type RoomLamp = 'shelf' | 'stand';

/** 모델에서 이름이 이 조명으로 시작하는, 빛나는 재질의 메시를 스위치로 씁니다. */
export type RoomLampSwitch = {
  /** 손가락으로 누르기 쉽게 실제보다 크게 잡은 자리입니다. */
  area: Vector3Tuple;
  lamp: RoomLamp;
  off: string;
  on: string;
};

/**
 * 여러 액자 위에 하나만 다는 조명입니다. 맨 윗줄 액자들의 가운데 위에 답니다.
 * 폭은 액자들이 차지한 폭에 `ratio`를 곱하고 `maxWidth`보다 길어지지 않습니다.
 */
export type RoomLightGroup = { maxWidth: number; ratio: number; slots: readonly string[] };

/** 액자 위 조명입니다. 폭은 액자를 따르고 `maxWidth`보다 길어지지 않습니다. */
export type RoomLightBar = {
  colors: { body: string; glow: string; mount: string };
  gap: number;
  /** 액자마다 달지 않고 묶어서 하나만 다는 조명입니다. 블렌더에서도 묶음 위에 하나로 구웠습니다. */
  groups?: readonly RoomLightGroup[];
  maxWidth: number;
  ratio: number;
};

/** 하루 중 빛을 따로 구운 때입니다. */
export const ROOM_TIMES = ['dawn', 'morning', 'sunset', 'evening'] as const;
export type RoomTime = (typeof ROOM_TIMES)[number];

/** 켜고 끌 수 없는 빛입니다. 두 번째 UV에 구웠습니다. */
export type RoomLightPaths = {
  /** 장식까지 놓고 구운 가구의 빛입니다. 장식이 놓이면 `props`를 대신합니다. */
  decor?: string;
  /** 액자 자리의 빛입니다. 작품을 걸지 않는 공간에는 없습니다. */
  frames?: string;
  props: string;
  room: string;
};

/** 한 때의 빛입니다. */
export type RoomLighting = {
  /** 피규어의 점에 담은 빛(아침에 구운 것)에 곱하는 색입니다. 없으면 그대로입니다. */
  figureTint?: readonly [r: number, g: number, b: number];
  /** 켜고 끄는 조명의 세기입니다. 1이면 구운 그대로입니다. */
  lamp: number;
  light: RoomLightPaths;
  /** 창밖에 세우는 그림입니다. */
  window?: string;
};

/** 무늬나 색을 입히는 그림입니다. */
export type RoomMap = {
  /** 색으로 쓰면 sRGB로 읽고, 명암만 쓰면 값 그대로 읽습니다. */
  color: boolean;
  /** 명암 무늬로 곱할 때 함께 곱하는 값입니다. 무늬의 평균이 1이 되게 맞춰, 무늬가 바탕을 어둡게 하지 않습니다. */
  gain?: number;
  path: string;
  /** 있으면 이만큼 되풀이해 깝니다. 없으면 가장자리에서 멈춥니다. */
  repeat?: number;
  /** 색을 제 밝기의 회색 쪽으로 이만큼(0~1) 빼, 너무 짙은 그림을 누그러뜨립니다. 가장 센 채널은 그대로 둡니다. */
  soften?: number;
};

/** 바닥입니다. */
export type RoomFloor =
  /** 명암 무늬를 깔고, 한 번 찍어 둔 방을 되비춥니다. */
  | { kind: 'reflective'; map: string; tileMeters: number }
  /** 색 무늬를 깔고, 모델의 바닥색에 `tint`를 곱한 색(채널마다 1까지)으로 물들입니다. */
  | {
      kind: 'tinted';
      map: string;
      /** 반사 바닥의 되비침에 견준 세기입니다. 1이면 같고, 없으면 되비추지 않습니다. */
      sheen?: number;
      tileMeters: number;
      tint: number;
      /** 무늬를 이 색(선형)과 `amount`만큼 섞어 결의 대비를 누그러뜨립니다. */
      wash?: { amount: number; color: readonly [r: number, g: number, b: number] };
    };

/** 창밖 그림을 세울 판입니다. 방 안쪽을 봅니다. */
export type RoomBackdrop = {
  height: number;
  /**
   * 그림 전체를 세웠을 때의 높이입니다. 판(`height`)이 이보다 낮으면 그림을 늘이지 않고 위를 잘라냅니다.
   * 벽 위로 판이 솟아 지붕 틈으로 보이지 않게 할 때 씁니다.
   */
  imageHeight?: number;
  /** 판의 한가운데입니다. */
  position: Vector3Tuple;
  rotationY: number;
  width: number;
};

/**
 * 칠의 느낌입니다. 바탕은 그대로 점의 색 x 구운 빛이고, 그 위에 결과 윤기를 조금 더합니다.
 * 윤기는 바닥에 되비치려고 한 번 찍어 둔 방을 되비춥니다. 따로 찍지 않아 비용이 거의 없습니다.
 */
export type RoomFinish = {
  /** 되비친 방을 흐리는 정도입니다. 찍어 둔 방의 작은 그림 단계로, 클수록 무딘 윤기입니다. */
  blur?: number;
  /** 방의 좌표에 맞춰 1m에 `perMeter`번 되풀이해 곱하는 명암 무늬입니다. */
  detail?: { map: string; perMeter: number };
  /** 되비친 방을 더하는 세기입니다. */
  sheen?: number;
};

/** 방과 작품을 보여준 뒤에 받는 장식입니다. */
export type RoomDecor = {
  /** 장식까지 구운 켜고 끄는 빛입니다. */
  lamp: string;
  maps: Readonly<Record<string, RoomMap>>;
  model: string;
  /** 이 이름으로 시작하는 메시에 그려 둔 화면을 띄웁니다. */
  screen?: string;
};

/**
 * 블렌더에서 빛을 구운 공간 하나를 그리는 데 필요한 값입니다. 방과 로비가 이 값만 다르고 그리는 방법은 같습니다.
 *
 * 메시 이름이 재질을 정합니다. `room*`은 방, `part*`는 가리는 칸막이, `*__cloth`는 명암 무늬,
 * `<그림>__tex`는 `assets.maps`, `<그림>__dtex`는 `assets.decor.maps`의 색 그림을 입힙니다.
 * `props__<칠>`은 `finishes`의 그 칠을 더합니다.
 */
export type BakedSceneSpec = {
  assets: {
    decor?: RoomDecor;
    /** 방 전체의 켜고 끄는 빛입니다. 때마다 다르지 않고 세기만 바꿉니다. */
    lamp: { props: string; room: string };
    maps: Readonly<Record<string, RoomMap>>;
    model: string;
  };
  /** 창마다 하나씩 세웁니다. 그림은 같은 때의 `window` 하나를 나눠 씁니다. */
  backdrop?: RoomBackdrop | readonly RoomBackdrop[];
  background: string;
  bounds: RoomBounds;
  /** 방의 메시도 다가갈 때 걷어냅니다. 벽 너머의 방을 볼 때 씁니다. */
  cutsRoom?: boolean;
  /** 방의 위쪽과 앞쪽 끝을 배경색으로 덮는 구간입니다. 높이와 앞뒤 거리입니다. */
  fade: { y: readonly [from: number, to: number]; z: readonly [from: number, to: number] };
  figure?: RoomFigure;
  /** 메시 이름의 `__` 뒤가 열쇠입니다. */
  finishes?: Readonly<Record<string, RoomFinish>>;
  floor: RoomFloor;
  frameColor: string;
  /** 늘 켜져 있는, 빛을 받지 않는 메시입니다. 이름의 앞부분이 열쇠입니다. */
  glows?: Readonly<Record<string, string>>;
  /** 셰이더 프로그램을 방끼리 섞어 쓰지 않게 붙이는 이름입니다. */
  id: string;
  /** 켜고 끄는 빛은 이 밝기까지를 0~1에 담았습니다. 굽는 스크립트와 같은 값이어야 합니다. */
  lampRange: number;
  /** 메시 이름의 앞부분이 열쇠입니다. */
  lamps: Readonly<Record<string, RoomLampSwitch>>;
  lightBar?: RoomLightBar;
  /** 때를 나눠 구운 방은 때마다 하나씩 둡니다. */
  lighting: RoomLighting | Readonly<Record<RoomTime, RoomLighting>>;
  /** 구운 빛은 이 밝기까지를 0~1에 담았습니다. 굽는 스크립트와 같은 값이어야 합니다. */
  lightRange: number;
  /** 액자의 빛을 바둑판처럼 모아 구운 한 줄의 칸 수입니다. 없으면 자리 수로 정합니다. */
  lightCells?: number;
  /** 바닥에 비칠 방을 찍는 자리입니다. */
  reflectionOrigin: Vector3Tuple;
  /**
   * 액자 자리입니다. 빛을 이 자리에 맞춰 구웠으므로 모델 파일과 함께 바꿔야 합니다.
   * 순서가 작품을 넘겨 보는 순서이고, 구운 빛이 놓인 차례입니다. 작품을 걸지 않는 공간은 비워 둡니다.
   */
  slots: readonly RoomSlot[];
};

/**
 * 작품을 거는 구운 방입니다. 구운 장면에 관, 카메라, 움직일 수 있는 범위를 더합니다.
 */
export type RoomSpec = BakedSceneSpec & {
  camera: RoomCamera;
  /** 구운 방은 모두 관리자가 전개도에서 자리를 정하는 관입니다. 자리마다 빛을 구웠기 때문입니다. */
  hall: PlacedHallId;
  /** 방 전체를 한 화면에 담을 때 맞추는 반폭과 반높이입니다. */
  halfExtents: { height: number; width: number };
  panLimit: RoomPanLimit;
};
