import type { GalleryRoomItem } from '@/entities/gallery/model/schema';

export type CommercialSlot = {
  /** 그림 앞에 비어 있는 거리입니다. 카메라가 이보다 물러나면 그 사이에 있는 것을 걷어냅니다. */
  clearance?: number;
  height: number;
  /** GLB 안의 그림 메시 이름(`art_<id>`)과 짝입니다. */
  id: string;
  position: readonly [number, number, number];
  rotationY: number;
  width: number;
};

export type CommercialWork = { item: GalleryRoomItem; slot: CommercialSlot };

const FACING_RIGHT = Math.PI / 2;
const FACING_LEFT = -Math.PI / 2;
/** 파티션과 벽 사이입니다. 벽에 걸린 액자와 조명이 나온 만큼 뺀 값입니다. */
const AISLE_CLEARANCE = 1.4;
const ROOM_CLEARANCE = 4.8;
/** 뒷벽 앞에는 탁자가 있습니다. 세로 화면에서 태블릿이 그림 아래를 가립니다. */
const BACK_CLEARANCE = 0.8;

/**
 * 액자 자리입니다. 빛을 이 자리에 맞춰 구웠으므로 모델 파일과 함께 바꿔야 합니다.
 * 순서가 작품을 거는 순서입니다.
 */
// prettier-ignore
export const COMMERCIAL_SLOTS: readonly CommercialSlot[] = [
  { id: 'back1', position: [-3.31, 1.5, -3.25], rotationY: 0, width: 0.78, height: 0.92, clearance: BACK_CLEARANCE },
  { id: 'back2', position: [-2.22, 1.5, -3.25], rotationY: 0, width: 0.96, height: 0.76, clearance: BACK_CLEARANCE },
  { id: 'back3', position: [-1.09, 1.5, -3.25], rotationY: 0, width: 0.86, height: 0.92, clearance: BACK_CLEARANCE },
  { id: 'back4', position: [-0.09, 1.5, -3.25], rotationY: 0, width: 0.7, height: 0.88, clearance: BACK_CLEARANCE },
  { id: 'back5', position: [0.93, 1.5, -3.25], rotationY: 0, width: 0.9, height: 0.76, clearance: BACK_CLEARANCE },
  { id: 'right1', position: [4, 1.5, -1.75], rotationY: FACING_LEFT, width: 0.9, height: 1, clearance: AISLE_CLEARANCE },
  { id: 'right2', position: [4, 1.5, -0.3], rotationY: FACING_LEFT, width: 1.15, height: 0.9, clearance: AISLE_CLEARANCE },
  { id: 'right3', position: [4, 1.5, 1.2], rotationY: FACING_LEFT, width: 0.9, height: 1, clearance: AISLE_CLEARANCE },
  { id: 'left1', position: [-4, 1.5, -1.15], rotationY: FACING_RIGHT, width: 1.15, height: 0.92, clearance: ROOM_CLEARANCE },
  { id: 'left2', position: [-4, 1.5, 0.95], rotationY: FACING_RIGHT, width: 0.92, height: 1, clearance: ROOM_CLEARANCE },
  { id: 'partL1', position: [1.66, 1.5, -0.75], rotationY: FACING_LEFT, width: 0.82, height: 1, clearance: ROOM_CLEARANCE },
  { id: 'partL2', position: [1.66, 1.5, 0.55], rotationY: FACING_LEFT, width: 0.95, height: 0.95, clearance: ROOM_CLEARANCE },
  { id: 'partR1', position: [1.84, 1.5, 0.55], rotationY: FACING_RIGHT, width: 0.95, height: 0.95, clearance: AISLE_CLEARANCE },
  { id: 'partR2', position: [1.84, 1.5, -0.75], rotationY: FACING_RIGHT, width: 0.82, height: 1, clearance: AISLE_CLEARANCE },
  { id: 'grid1', position: [2.31, 1.7, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid2', position: [2.63, 1.7, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid3', position: [2.95, 1.7, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid4', position: [3.27, 1.7, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid5', position: [3.59, 1.7, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid6', position: [2.31, 1.27, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid7', position: [2.63, 1.27, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid8', position: [2.95, 1.27, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid9', position: [3.27, 1.27, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
  { id: 'grid10', position: [3.59, 1.27, -3.23], rotationY: 0, width: 0.24, height: 0.31, clearance: BACK_CLEARANCE },
];

export const COMMERCIAL_CAMERA = {
  far: 80,
  fov: 30,
  home: [0, 0.95, -0.1],
  /** 더 돌리면 카메라가 옆벽 밖으로 나가 방의 뒤편이 보입니다. */
  maxYaw: Math.PI / 6,
  maxZoom: 2.6,
  minZoom: 0.72,
  near: 0.1,
  pitch: (25 * Math.PI) / 180,
} as const;

const PAN_LIMIT = { maxX: 2.6, maxZ: 2.6, minX: -2.6, minZ: -2.2 } as const;
const ROOM_HALF_WIDTH = 4.25;
const ROOM_HALF_HEIGHT = 2.95;
/** 작은 액자에는 더 다가가도록 여백을 액자 크기에 맞춥니다. */
const FOCUS_MARGIN = { x: 0.12, y: 0.3 } as const;
const MAT_RATIO = 0.06;
const MAX_OVERSHOOT = 0.08;
const TAN_HALF_FOV = Math.tan((COMMERCIAL_CAMERA.fov * Math.PI) / 360);

/**
 * 값을 범위 안으로 맞춥니다.
 */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 작품을 정해진 자리에 순서대로 겁니다. 자리보다 많은 작품은 감상 화면과 글 목록에서만 봅니다.
 */
export const hangWorks = (items: GalleryRoomItem[]): CommercialWork[] =>
  items.slice(0, COMMERCIAL_SLOTS.length).map((item, index) => ({
    item,
    slot: COMMERCIAL_SLOTS[index],
  }));

/**
 * 방 전체를 보는 거리입니다. 가로 화면은 방의 폭에, 세로 화면은 높이에 맞춥니다.
 */
export const resolveOverviewDistance = (aspect: number, zoom: number) =>
  Math.min(ROOM_HALF_WIDTH / (TAN_HALF_FOV * aspect), ROOM_HALF_HEIGHT / TAN_HALF_FOV) / zoom;

/**
 * 액자 하나를 정면에서 화면에 꽉 차지 않게 보는 거리입니다.
 */
export const resolveFocusDistance = ({ height, width }: CommercialSlot, aspect: number) =>
  Math.max(
    (height * (0.5 + FOCUS_MARGIN.y)) / TAN_HALF_FOV,
    (width * (0.5 + FOCUS_MARGIN.x)) / (TAN_HALF_FOV * aspect),
  );

/**
 * 카메라에서 이 거리까지의 파티션과 액자를 걷어냅니다. 가리는 것이 없으면 0입니다.
 */
export const resolveCutDistance = ({ clearance }: CommercialSlot, distance: number) =>
  clearance ? Math.max(0, distance - clearance) : 0;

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
export const clampYaw = (yaw: number) =>
  clamp(yaw, -COMMERCIAL_CAMERA.maxYaw, COMMERCIAL_CAMERA.maxYaw);

/**
 * 끄는 동안의 각도입니다. 끝을 넘으면 조금만 따라가, 벽에 부딪힌 듯 뚝 멈추지 않습니다.
 */
export const resistYaw = (yaw: number) => {
  const excess = yaw - clampYaw(yaw);

  return clampYaw(yaw) + Math.sign(excess) * MAX_OVERSHOOT * (1 - Math.exp(-Math.abs(excess)));
};

/**
 * 확대 배율을 허용 범위로 맞춥니다.
 */
export const clampZoom = (zoom: number) =>
  clamp(zoom, COMMERCIAL_CAMERA.minZoom, COMMERCIAL_CAMERA.maxZoom);

/**
 * 액자 안에서 그림이 차지할 크기입니다. 비율이 다르면 자르지 않고 남는 자리를 여백으로 둡니다.
 */
export const fitArtwork = (
  { height, width }: Pick<CommercialSlot, 'height' | 'width'>,
  aspect: number,
) => {
  const mat = Math.min(height, width) * MAT_RATIO;
  const fittedHeight = Math.min(height - mat * 2, (width - mat * 2) / aspect);

  return { height: fittedHeight, width: fittedHeight * aspect };
};

/**
 * 이웃한 작품의 번호입니다. 감상 중에는 작품 안에서, 방에서는 전체 시점(-1)과 걸린 작품 사이를 오갑니다.
 */
export const resolveNextIndex = (
  index: number,
  step: -1 | 1,
  { isArtworkOpen, itemCount }: { isArtworkOpen: boolean; itemCount: number },
) =>
  isArtworkOpen
    ? clamp(index + step, 0, itemCount - 1)
    : clamp(index + step, -1, Math.min(itemCount, COMMERCIAL_SLOTS.length) - 1);
