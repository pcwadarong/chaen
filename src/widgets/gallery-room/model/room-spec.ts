import type { GalleryHallId } from '@/entities/gallery/model/halls';

type Vector3Tuple = readonly [x: number, y: number, z: number];

/** 액자의 모양입니다. 같은 모양의 자리끼리 나눠 씁니다. */
export type FrameStyle = {
  /** 큰 그림은 위쪽 선을 맞춰 걸고, 판대의 작은 그림은 가운데를 맞춥니다. */
  align: 'center' | 'top';
  depth: number;
  hasLight: boolean;
  mat: number;
  /** 액자 틀의 폭입니다. */
  width: number;
};

export type RoomSlot = {
  /** 그림 앞에 비어 있는 거리입니다. 카메라가 이보다 물러나면 그 사이에 있는 것을 걷어냅니다. */
  clearance: number;
  id: string;
  /** 자리의 한가운데입니다. 벽에 닿는 면에 있습니다. */
  position: Vector3Tuple;
  rotationY: number;
  /** 액자의 긴 변입니다. 짧은 변은 작품의 비율을 따릅니다. */
  size: number;
  style: FrameStyle;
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
  /** 둘러볼 때 돌 수 있는 각도입니다. */
  maxYaw: number;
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

/** 액자 위 조명입니다. 폭은 액자를 따르고 `maxWidth`보다 길어지지 않습니다. */
export type RoomLightBar = {
  colors: { body: string; glow: string; mount: string };
  gap: number;
  maxWidth: number;
  ratio: number;
};

/** 방을 처음 그릴 때 받는 텍스처입니다. 빛은 두 번째 UV에 구웠습니다. */
export type RoomTexturePaths = {
  /** 켜고 끌 수 없는 빛입니다. */
  light: { frames: string; props: string; room: string };
  /** 켜고 끄는 조명의 빛입니다. 액자는 조명과 무관해 없습니다. */
  lamp: { props: string; room: string };
  /** 무늬 텍스처입니다. */
  extra: { corduroy: string; rug: string; tile: string };
};

/**
 * 방과 작품을 보여준 뒤에 받는 장식입니다.
 * 빛은 장식의 그림자까지 구운 것이라, 장식이 놓이면 가구의 빛을 대신합니다.
 */
export type RoomDecorPaths = {
  model: string;
  textures: { figure: string; lamp: string; light: string };
};

/**
 * 블렌더에서 빛을 구운 방 하나를 그리는 데 필요한 값입니다. 방마다 이 값만 다르고 그리는 방법은 같습니다.
 */
export type RoomSpec = {
  assets: { decor?: RoomDecorPaths; model: string; textures: RoomTexturePaths };
  background: string;
  bounds: RoomBounds;
  camera: RoomCamera;
  /** 방의 위쪽과 앞쪽 끝을 배경색으로 덮는 구간입니다. 높이와 앞뒤 거리입니다. */
  fade: { y: readonly [from: number, to: number]; z: readonly [from: number, to: number] };
  figure?: RoomFigure;
  hall: GalleryHallId;
  /** 방 전체를 한 화면에 담을 때 맞추는 반폭과 반높이입니다. */
  halfExtents: { height: number; width: number };
  /** 셰이더 프로그램을 방끼리 섞어 쓰지 않게 붙이는 이름입니다. */
  id: string;
  /** 켜고 끄는 빛은 이 밝기까지를 0~1에 담았습니다. 굽는 스크립트와 같은 값이어야 합니다. */
  lampRange: number;
  /** 메시 이름의 앞부분이 열쇠입니다. */
  lamps: Readonly<Record<string, RoomLampSwitch>>;
  lightBar: RoomLightBar;
  /** 구운 빛은 이 밝기까지를 0~1에 담았습니다. 굽는 스크립트와 같은 값이어야 합니다. */
  lightRange: number;
  panLimit: RoomPanLimit;
  /** 바닥에 비칠 방을 찍는 자리입니다. */
  reflectionOrigin: Vector3Tuple;
  /**
   * 액자 자리입니다. 빛을 이 자리에 맞춰 구웠으므로 모델 파일과 함께 바꿔야 합니다.
   * 순서가 작품을 넘겨 보는 순서이고, 구운 빛이 놓인 차례입니다.
   */
  slots: readonly RoomSlot[];
};
