import type { PlacedHallId } from '@/entities/gallery/model/hall-walls';
import type { DayTime } from '@/entities/scene/model/day-time';
import type { Doorway } from '@/entities/walker/model/doorway';
import type { MaterialKind } from '@/entities/walker/model/playcanvas/surface-response';

type Vector3Tuple = readonly [x: number, y: number, z: number];

/** 액자의 모양입니다. 같은 모양의 자리끼리 나눠 씁니다. */
export type FrameStyle = {
  /** 큰 그림은 위쪽 선을 맞춰 걸고, 판대의 작은 그림은 가운데를 맞춥니다. */
  align: 'center' | 'top';
  /** 필름은 방 조명과 별개로 지정한 색으로 빛나고 그림자를 드리우지 않습니다. */
  backlit?: { color: string };
  depth: number;
  hasLight: boolean;
  mat: number;
  /** 액자 틀의 폭입니다. */
  width: number;
};

export type RoomSlot = {
  /** 작품의 비율과 상관없이 이 비율(가로/세로)의 칸을 채웁니다. 작품은 잘라서 칸에 맞춥니다. */
  aspect?: number;
  /** 그림 앞에 비어 있는 거리입니다. 카메라가 이보다 물러나면 그 사이에 있는 것을 걷어냅니다. */
  clearance: number;
  id: string;
  /** 다가갈 때 내려다보는 각도입니다. 탁자에 눕혀 둔 사진처럼 위를 보는 자리에 씁니다. 없으면 정면에서 봅니다. */
  pitch?: number;
  /** 자리의 한가운데입니다. 벽에 닿는 면에 있습니다. */
  position: Vector3Tuple;
  rotationY: number;
  /** 액자의 긴 변입니다. 짧은 변은 작품의 비율을 따릅니다. */
  size: number;
  style: FrameStyle;
  /**
   * 액자를 새로 걸지 않고, 장식 모델의 이 이름의 메시에 작품을 입힙니다. 메시의 UV가 사진의 자리입니다.
   * 작품이 없으면 모델에 칠해 둔 그대로 둡니다.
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
  minZoom: number;
  near: number;
  /** 방 전체를 내려다보는 각도입니다. */
  pitch: number;
};

/** 카메라가 따라가며 바라볼 수 있는 바닥의 범위입니다. */
export type RoomPanLimit = { maxX: number; maxZ: number; minX: number; minZ: number };

/** 걸어서 지나갈 수 없는 가구입니다. 네모는 반폭과 반깊이와 비스듬히 돌린 각도(라디안), 둥근 것은 반지름입니다. */
export type RoomSolid = { x: number; z: number } & (
  | { halfX: number; halfZ: number; rotationY?: number }
  | { radius: number }
);

/** 방에서 걷는 데 필요한 값입니다. */
export type RoomWalk = {
  /** 로비로 나가는 문간입니다. 이 옆은 배경이라 걸을 수 없습니다. */
  doorway: Doorway;
  /** 칸막이 너머입니다. `from`보다 오른쪽으로 들어가면 카메라가 `lookAt`(x)까지 가서 칸막이를 비켜 봅니다. */
  nook?: { from: number; lookAt: number };
  solids: readonly RoomSolid[];
  /** 들어와서 서는 자리입니다. 뒷벽을 봅니다. */
  spawn: { x: number; z: number };
};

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

/** 세 전시실이 돌려 쓰는 소품입니다. 원점은 놓이는 바닥, 벽등은 벽에 닿는 판의 가운데입니다. */
export type RoomPropKind = 'cushion' | 'lamp' | 'plant' | 'pouf' | 'sconce';

/** 방에 놓는 소품 하나입니다. */
export type RoomProp = {
  kind: RoomPropKind;
  position: Vector3Tuple;
  rotationY?: number;
  scale?: number | Vector3Tuple;
};

/** 켜고 끄는 조명입니다. */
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
  /** 액자마다 달지 않고 묶어서 하나만 다는 조명입니다. */
  groups?: readonly RoomLightGroup[];
  maxWidth: number;
  ratio: number;
};

/** 하루 중 분위기를 따로 정한 때입니다. */
export type RoomTime = DayTime;

/** 선형 색입니다. 셰이더가 계산하는 값 그대로입니다. */
export type LinearColor = readonly [r: number, g: number, b: number];

/**
 * 조명이 무엇인지에 따라 때마다 달라지는 정도가 다릅니다.
 * `key`는 앞쪽 위의 큰 빛, `sky`는 고르게 채우는 빛, `ceiling`은 천장에서 내려오며 등의 빛이 튄 것까지 더한 빛, `wall`은 벽과 그림을 비추는 등,
 * `window`는 창으로 드는 하늘빛, `sun`은 볕, `film`은 항상 켜진 필름 뒤판, `stand`와 `shelf`는 켜고 끄는 등입니다.
 */
export type RoomLightKind =
  | 'ceiling'
  | 'film'
  | 'key'
  | 'sky'
  | 'sun'
  | 'wall'
  | 'window'
  | RoomLamp;

/** 방에 놓는 조명 하나입니다. */
export type RoomLight = {
  /** 비추는 원뿔 전체의 각도(도)입니다. `target`이 있을 때만 씁니다. */
  angle?: number;
  /** 그림자를 드리웁니다. 방이 움직이지 않아 한 번만 그리지만, 읽는 비용은 픽셀마다 듭니다. */
  castsShadow?: boolean;
  color?: LinearColor;
  /** 원뿔에서 흐려지지 않는 가운데의 비율입니다. 없으면 가운데부터 흐려집니다. */
  hardness?: number;
  /** 1m 앞의 면을 정면으로 비출 때의 밝기입니다. 거리의 제곱으로 줄어듭니다. */
  intensity: number;
  kind: RoomLightKind;
  /** 창살 모양으로 가린 볕입니다. 빛의 원뿔에서 창이 차지하는 폭과 높이의 비율입니다. */
  panes?: readonly [width: number, height: number];
  position: Vector3Tuple;
  /** 이보다 먼 것은 비추지 않습니다. 그림자 없는 등이 벽 너머까지 새지 않게 막습니다. */
  range: number;
  /** 비추는 곳입니다. 없으면 사방으로 퍼집니다. */
  target?: Vector3Tuple;
  /** 이때만 켭니다. 때마다 드는 방향이 다른 볕에 씁니다. */
  time?: RoomTime;
};

/** 한 때의 분위기입니다. 볕이 들지 않는 때는 `sun`이 `null`입니다. */
export type RoomMood = {
  ambient: { color: LinearColor; level: number };
  /** 켜 둔 등의 밝기입니다. */
  lamp: number;
  sun: { color: LinearColor; level: number } | null;
  wall: number;
  window: { color: LinearColor; level: number };
};

/** 방의 조명입니다. 그릴 때 엔진이 실시간으로 계산합니다. */
export type RoomLighting = {
  /** 사방에서 고르게 받는 빛의 세기입니다. */
  ambient: number;
  /** 벽등과 그림 조명이 벽과 바닥에 튀어 방을 채우는 빛입니다. `wall`과 함께 밝아집니다. */
  bounce: LinearColor;
  lights: readonly RoomLight[];
  /** 방이 때마다 다르게 정한 분위기입니다. */
  moods?: Partial<Record<RoomTime, Partial<RoomMood>>>;
  /** 조명을 다는 액자마다, 그리고 묶음마다 하나씩 비추는 등의 세기입니다. */
  pictures?: number;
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
  /** 마룻결에 공통 바탕색(선형)을 곱합니다. */
  | {
      kind: 'tinted';
      map: string;
      /** 바닥에 비치는 방의 밝기입니다. 없으면 되비추지 않습니다. */
      sheen?: number;
      tileMeters: number;
      tint: readonly [r: number, g: number, b: number];
      /** 무늬를 이 색(선형)과 `amount`만큼 섞어 결의 대비를 누그러뜨립니다. */
      wash?: { amount: number; color: readonly [r: number, g: number, b: number] };
    };

/** 창밖 그림을 세울 판입니다. 방 안쪽을 봅니다. */
export type RoomBackdrop = {
  height: number;
  /** 판의 한가운데입니다. */
  position: Vector3Tuple;
  rotationY: number;
  width: number;
};

/**
 * 칠의 느낌입니다. 점의 색 위에 결과 윤기를 조금 더합니다.
 * 윤기는 바닥에 되비치려고 한 번 찍어 둔 방을 되비춥니다. 따로 찍지 않아 비용이 거의 없습니다.
 */
export type RoomFinish = {
  /** 마을과 실내에서 같은 반사 기준을 쓰는 재질입니다. */
  kind: MaterialKind;
  /** 방의 좌표에 맞춰 1m에 `perMeter`번 되풀이해 곱하는 명암 무늬입니다. */
  detail?: { map: string; perMeter: number; strength?: number };
};

/** 방과 작품을 보여준 뒤에 받는 장식입니다. */
export type RoomDecor = {
  maps: Readonly<Record<string, RoomMap>>;
  model: string;
  /** 이 이름으로 시작하는 메시에 그려 둔 화면을 띄웁니다. */
  screen?: string;
};

/**
 * 모델 하나로 된 방을 그리는 데 필요한 값입니다. 방마다 이 값만 다르고 그리는 방법은 같습니다.
 *
 * 메시 이름이 재질을 정합니다. `room*`은 방, `part*`는 가리는 칸막이, `*__cloth`는 명암 무늬,
 * `<그림>__tex`는 `assets.maps`, `<그림>__dtex`는 `assets.decor.maps`의 색 그림을 입힙니다.
 * `props__<칠>`은 `finishes`의 그 칠을 더합니다.
 */
export type RoomSpec = {
  assets: {
    decor?: RoomDecor;
    maps: Readonly<Record<string, RoomMap>>;
    model: string;
  };
  /** 창밖에 세우는 그림입니다. 때마다 하나씩 둡니다. */
  backdrop?: RoomBackdrop & { maps: Readonly<Record<RoomTime, string>> };
  background: string;
  bounds: RoomBounds;
  camera: RoomCamera;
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
  /** 관리자가 전개도에서 자리를 정하는 관입니다. */
  hall: PlacedHallId;
  /** 방 전체를 한 화면에 담을 때 맞추는 반폭과 반높이입니다. */
  halfExtents: { height: number; width: number };
  /** 메시 이름의 앞부분이 열쇠입니다. */
  lamps: Readonly<Record<string, RoomLampSwitch>>;
  lightBar?: RoomLightBar;
  lighting: RoomLighting;
  panLimit: RoomPanLimit;
  /** 소품 파일에서 가져와 놓는 것입니다. */
  props: readonly RoomProp[];
  /** 바닥에 비칠 방을 찍는 자리입니다. */
  reflectionOrigin: Vector3Tuple;
  /**
   * 액자 자리입니다. 순서가 작품을 넘겨 보는 순서입니다.
   */
  slots: readonly RoomSlot[];
  /** 돌려 쓰는 소품에 이 방에서 칠할 색입니다. 메시 이름의 앞부분이 열쇠입니다. */
  tints?: Readonly<Record<string, string>>;
  walk: RoomWalk;
  /** 벽도 그림자를 드리웁니다. 창으로만 볕이 들어야 하는 방에 씁니다. */
  wallsCastShadow?: boolean;
};
