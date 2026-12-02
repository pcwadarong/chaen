import type { GalleryRoomItem } from '@/entities/gallery/model/schema';

type FrameStyle = {
  /** 큰 그림은 위쪽 선을 맞춰 걸고, 판대의 작은 그림은 가운데를 맞춥니다. */
  align: 'center' | 'top';
  depth: number;
  hasLight: boolean;
  mat: number;
  /** 액자 틀의 폭입니다. */
  width: number;
};

export type CommercialSlot = {
  /** 그림 앞에 비어 있는 거리입니다. 카메라가 이보다 물러나면 그 사이에 있는 것을 걷어냅니다. */
  clearance: number;
  id: string;
  /** 자리의 한가운데입니다. 벽에 닿는 면에 있습니다. */
  position: readonly [number, number, number];
  rotationY: number;
  /** 액자의 긴 변입니다. 짧은 변은 작품의 비율을 따릅니다. */
  size: number;
  style: FrameStyle;
};

/** 방문자에게 보이는 작품과 자리입니다. 걸린 작품의 자리가 앞에 와서, 둘의 번호가 같습니다. */
export type CommercialHanging = {
  items: GalleryRoomItem[];
  slots: CommercialSlot[];
  works: CommercialWork[];
};

export type CommercialWork = { item: GalleryRoomItem; slot: CommercialSlot };
export type CommercialFrame = ReturnType<typeof resolveFrame>;

/** 벽의 안쪽 면입니다. 앞쪽은 어둠 속으로 이어집니다. */
export const COMMERCIAL_BOUNDS = { back: -2.35, height: 4.2, left: -3.84, right: 3.69 } as const;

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
/** 작품이 없는 자리에 걸어 둘 빈 액자의 비율입니다. */
const EMPTY_ASPECT = 0.8;

/**
 * 액자 자리입니다. 방 배치 도구에서 정한 값이고, 빛을 이 자리에 맞춰 구웠으므로 모델 파일과 함께 바꿔야 합니다.
 * 순서가 작품을 넘겨 보는 순서이고, 구운 빛이 놓인 차례입니다.
 */
// prettier-ignore
export const COMMERCIAL_SLOTS: readonly CommercialSlot[] = [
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
];

export const COMMERCIAL_CAMERA = {
  far: 80,
  fov: 30,
  home: [-0.175, 0.95, 0.35],
  /** 더 돌리면 카메라가 옆벽 밖으로 나가 방의 뒤편이 보입니다. */
  maxYaw: Math.PI / 6,
  maxZoom: 2.6,
  minZoom: 0.72,
  near: 0.1,
  pitch: (27 * Math.PI) / 180,
} as const;

/** 작은 탁자 위 피규어입니다. 서 있는 바닥의 가운데, 바라보는 방향, 키입니다. */
export const COMMERCIAL_FIGURE = {
  height: 0.4,
  pitch: (9 * Math.PI) / 180,
  position: [-1.562, 0.5285, 0.382],
  rotationY: (14 * Math.PI) / 180,
  width: 0.2,
} as const;

const PAN_LIMIT = { maxX: 2.3, maxZ: 2.6, minX: -2.45, minZ: -1.3 } as const;
const ROOM_HALF_WIDTH = 3.875;
const ROOM_HALF_HEIGHT = 2.95;
/** 작은 액자에는 더 다가가도록 여백을 액자 크기에 맞춥니다. */
const FOCUS_MARGIN = { x: 0.12, y: 0.3 } as const;
/** 둘러볼 때 피규어의 옆얼굴까지만 돕니다. 더 돌면 조명이 앞을 가립니다. */
export const FIGURE_MAX_YAW = (70 * Math.PI) / 180;
const FIGURE_MARGIN = { x: 0.5, y: 0.34 } as const;
const MAX_OVERSHOOT = 0.08;
const TAN_HALF_FOV = Math.tan((COMMERCIAL_CAMERA.fov * Math.PI) / 360);

/**
 * 값을 범위 안으로 맞춥니다.
 */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 작품을 정해 둔 자리에 겁니다. 자리가 없는 작품은 감상 화면과 글 목록에서만 봅니다.
 * 볼 수 없는 작품의 자리는 빈 자리와 구분되지 않게 빈 액자로 둡니다.
 */
export const hangWorks = (items: readonly GalleryRoomItem[]): CommercialHanging => {
  const itemBySlot = new Map(items.flatMap(item => (item.slotId ? [[item.slotId, item]] : [])));
  const works = COMMERCIAL_SLOTS.flatMap(slot => {
    const item = itemBySlot.get(slot.id);

    return item ? [{ item, slot }] : [];
  });
  const hung = new Set(works.map(({ item }) => item));

  return {
    items: [...hung, ...items.filter(item => !hung.has(item))],
    slots: [
      ...works.map(({ slot }) => slot),
      ...COMMERCIAL_SLOTS.filter(({ id }) => !itemBySlot.has(id)),
    ],
    works,
  };
};

/**
 * 방 전체를 보는 거리입니다. 가로 화면은 방의 폭에, 세로 화면은 높이에 맞춥니다.
 */
export const resolveOverviewDistance = (aspect: number, zoom: number) =>
  Math.min(ROOM_HALF_WIDTH / (TAN_HALF_FOV * aspect), ROOM_HALF_HEIGHT / TAN_HALF_FOV) / zoom;

/**
 * 작품의 비율에 맞춘 액자입니다. 여백의 폭은 어느 쪽이나 같고, 작품을 자르지 않습니다.
 */
export const resolveFrame = (
  { position: [x, y, z], size, style }: CommercialSlot,
  aspect: number = EMPTY_ASPECT,
) => {
  const border = 2 * (style.width + style.mat);
  const width = Math.min(size, (size - border) * aspect + border);
  const height = (width - border) / aspect + border;
  const offsetY = style.align === 'top' ? (size - height) / 2 : 0;

  return {
    art: { height: height - border, width: width - border },
    height,
    offsetY,
    /** 틀 안쪽의 크기입니다. 여백과 그림이 들어갑니다. */
    opening: { height: height - 2 * style.width, width: width - 2 * style.width },
    position: [x, y + offsetY, z] as const,
    width,
  };
};

/**
 * 액자 하나를 정면에서 화면에 꽉 차지 않게 보는 거리입니다.
 */
export const resolveFocusDistance = (
  { height, width }: Pick<CommercialFrame, 'height' | 'width'>,
  aspect: number,
) =>
  Math.max(
    (height * (0.5 + FOCUS_MARGIN.y)) / TAN_HALF_FOV,
    (width * (0.5 + FOCUS_MARGIN.x)) / (TAN_HALF_FOV * aspect),
  );

/**
 * 피규어를 눈높이에서 보는 거리입니다.
 */
export const resolveFigureDistance = (aspect: number) =>
  Math.max(
    (COMMERCIAL_FIGURE.height * (0.5 + FIGURE_MARGIN.y)) / TAN_HALF_FOV,
    (COMMERCIAL_FIGURE.width * (0.5 + FIGURE_MARGIN.x)) / (TAN_HALF_FOV * aspect),
  );

/**
 * 카메라에서 이 거리까지의 파티션과 액자를 걷어냅니다. 가리는 것이 없으면 0입니다.
 */
export const resolveCutDistance = (
  { clearance }: Pick<CommercialSlot, 'clearance'>,
  distance: number,
) => Math.max(0, distance - clearance);

/**
 * 끌어서 옮긴 시선을 방 안에 붙잡아 둡니다.
 */
export const clampPan = (x: number, z: number) => ({
  x: clamp(x, PAN_LIMIT.minX, PAN_LIMIT.maxX),
  z: clamp(z, PAN_LIMIT.minZ, PAN_LIMIT.maxZ),
});

/**
 * 보고 있는 방향을 기준으로 바닥 위를 움직입니다. `right`는 오른쪽, `back`은 카메라 쪽입니다.
 */
export const moveOnFloor = (
  target: { x: number; z: number },
  right: number,
  back: number,
  yaw: number,
) =>
  clampPan(
    target.x + right * Math.cos(yaw) + back * Math.sin(yaw),
    target.z - right * Math.sin(yaw) + back * Math.cos(yaw),
  );

/**
 * 좌우로 돌린 각도를 허용 범위로 맞춥니다.
 */
export const clampYaw = (yaw: number, limit: number = COMMERCIAL_CAMERA.maxYaw) =>
  clamp(yaw, -limit, limit);

/**
 * 끄는 동안의 각도입니다. 끝을 넘으면 조금만 따라가, 벽에 부딪힌 듯 뚝 멈추지 않습니다.
 */
export const resistYaw = (yaw: number, limit: number = COMMERCIAL_CAMERA.maxYaw) => {
  const inside = clampYaw(yaw, limit);
  const excess = yaw - inside;

  return inside + Math.sign(excess) * MAX_OVERSHOOT * (1 - Math.exp(-Math.abs(excess)));
};

/**
 * 확대 배율을 허용 범위로 맞춥니다.
 */
export const clampZoom = (zoom: number) =>
  clamp(zoom, COMMERCIAL_CAMERA.minZoom, COMMERCIAL_CAMERA.maxZoom);

/**
 * 이웃한 작품의 번호입니다. 감상 중에는 작품 안에서, 방에서는 전체 시점(-1)과 걸린 작품 사이를 오갑니다.
 */
export const resolveNextIndex = (
  index: number,
  step: -1 | 1,
  {
    hungCount,
    isArtworkOpen,
    itemCount,
  }: {
    hungCount: number;
    isArtworkOpen: boolean;
    itemCount: number;
  },
) =>
  isArtworkOpen ? clamp(index + step, 0, itemCount - 1) : clamp(index + step, -1, hungCount - 1);
