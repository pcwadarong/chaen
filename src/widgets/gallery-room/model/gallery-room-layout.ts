import type { GalleryRoomItem } from '@/entities/gallery/model/schema';

export const GALLERY_ROOM = {
  eyeHeight: 1.75,
  /** 정면 벽 앞에 창과 소품을 두는 공간의 깊이입니다. 옆벽 작품은 이 앞까지만 겁니다. */
  endBayDepth: 4.4,
  fov: 50,
  frontZ: 5,
  halfWidth: 5.2,
  height: 4.8,
} as const;

const END_WALL_CAPACITY = 3;
const END_WALL_MAX_WIDTH = 8.8;
const FRAME_HEIGHT = 2.1;
const FRAME_MAX_WIDTH = 2.9;
const FRAME_GAP = 1.3;
const FRAME_CENTER_Y = 2.25;
const EMPTY_FRAME_ASPECT = 4 / 3;
const EMPTY_FRAME_COUNT = 3;
const MIN_ROOM_DEPTH = 7.5;
/** 그림 바깥의 대지와 틀이 더하는 크기입니다. */
const FRAME_BORDER = 0.54;
const FRAME_HEIGHT_MARGIN = 1.46;
const FRAME_WIDTH_MARGIN = 1.1;
const VIEW_DROP_PER_DISTANCE = 0.022;
const WALL_CLEARANCE = 0.8;
const OVERVIEW_MAX_STEP_BACK = 2.8;

export type GalleryFrame = {
  height: number;
  item: GalleryRoomItem | null;
  position: [number, number, number];
  rotationY: number;
  width: number;
};

/** `hasSideFrames`가 거짓이면 양쪽 벽이 비어 있어 가구로 채웁니다. */
export type GalleryRoomLayout = {
  depth: number;
  frames: GalleryFrame[];
  hasSideFrames: boolean;
};

export type GalleryInteriorProps = Pick<GalleryRoomLayout, 'depth' | 'hasSideFrames'>;

type Slot = { height: number; item: GalleryRoomItem | null; width: number };

/**
 * 작품 비율을 유지하면서 벽에 걸 수 있는 크기로 맞춥니다.
 */
const createSlot = (item: GalleryRoomItem | null): Slot => {
  const aspect = item?.aspect ?? EMPTY_FRAME_ASPECT;
  const width = Math.min(FRAME_HEIGHT * aspect, FRAME_MAX_WIDTH);

  return { height: width / aspect, item, width };
};

/**
 * 벽을 따라 차례로 놓았을 때 각 작품의 중심과 전체 길이를 계산합니다.
 */
const placeAlongWall = (slots: Slot[], gap: number) => {
  const centers: number[] = [];
  let cursor = 0;

  for (const { width } of slots) {
    centers.push(cursor + width / 2);
    cursor += width + gap;
  }

  return { centers, length: Math.max(0, cursor - gap) };
};

/**
 * 정면 벽에 세 점까지 걸고, 나머지는 양쪽 벽에 시계 방향으로 이어지게 겁니다.
 * 들어섰을 때 작품이 정면으로 보이고, 작품이 많아지면 방이 깊어집니다.
 */
export const createGalleryRoomLayout = (items: GalleryRoomItem[]): GalleryRoomLayout => {
  const { endBayDepth, halfWidth } = GALLERY_ROOM;
  const slots = (
    items.length > 0 ? items : Array.from({ length: EMPTY_FRAME_COUNT }, () => null)
  ).map(createSlot);
  const sideCount = Math.max(0, slots.length - END_WALL_CAPACITY);
  const leftCount = Math.ceil(sideCount / 2);
  const leftSlots = slots.slice(0, leftCount);
  const endSlots = slots.slice(leftCount, leftCount + END_WALL_CAPACITY);
  const rightSlots = slots.slice(leftCount + END_WALL_CAPACITY);

  const left = placeAlongWall(leftSlots, FRAME_GAP);
  const right = placeAlongWall(rightSlots, FRAME_GAP);
  const depth = Math.max(MIN_ROOM_DEPTH, Math.max(left.length, right.length) + endBayDepth);

  const end = placeAlongWall(endSlots, FRAME_GAP);
  const endScale = Math.min(1, END_WALL_MAX_WIDTH / end.length);

  return {
    depth,
    hasSideFrames: sideCount > 0,
    frames: [
      ...leftSlots.map(
        (slot, index): GalleryFrame => ({
          ...slot,
          position: [-halfWidth, FRAME_CENTER_Y, -left.centers[index]],
          rotationY: Math.PI / 2,
        }),
      ),
      ...endSlots.map(
        (slot, index): GalleryFrame => ({
          height: slot.height * endScale,
          item: slot.item,
          position: [(end.centers[index] - end.length / 2) * endScale, FRAME_CENTER_Y, -depth],
          rotationY: 0,
          width: slot.width * endScale,
        }),
      ),
      ...rightSlots.map(
        (slot, index): GalleryFrame => ({
          ...slot,
          position: [halfWidth, FRAME_CENTER_Y, right.centers[index] - right.length],
          rotationY: -Math.PI / 2,
        }),
      ),
    ],
  };
};

type CameraStop = { position: [number, number, number]; target: [number, number, number] };

/**
 * 액자 하나가 화면에 다 들어오는 카메라 위치를 계산합니다. 액자가 없으면 입구에서 본 전경입니다.
 */
export const resolveCameraStop = (
  frame: GalleryFrame | undefined,
  viewportAspect: number,
  depth: number,
): CameraStop => {
  const { eyeHeight, fov, frontZ, halfWidth } = GALLERY_ROOM;
  const visibleHeightPerDistance = 2 * Math.tan((fov * Math.PI) / 360);

  if (!frame) {
    // 세로 화면에서는 문 밖으로 물러나 정면 벽이 다 보이게 합니다.
    // 더 물러나면 방 바닥의 앞쪽 끝이 화면 아래로 드러납니다.
    const fitZ = END_WALL_MAX_WIDTH / (visibleHeightPerDistance * viewportAspect) - depth;
    const z = Math.min(Math.max(fitZ, frontZ - 0.5), frontZ + OVERVIEW_MAX_STEP_BACK);

    return { position: [0, eyeHeight, z], target: [0, eyeHeight + 0.2, -depth] };
  }

  const [x, y, z] = frame.position;
  const isEndWall = frame.rotationY === 0;
  const distance = Math.min(
    Math.max(
      ((frame.height + FRAME_BORDER) * FRAME_HEIGHT_MARGIN) / visibleHeightPerDistance,
      ((frame.width + FRAME_BORDER) * FRAME_WIDTH_MARGIN) /
        (visibleHeightPerDistance * viewportAspect),
    ),
    (isEndWall ? depth + frontZ : halfWidth * 2) - WALL_CLEARANCE,
  );
  // 아래 조작 패널이 위 제목보다 커서, 그 사이에 오도록 시선을 조금 낮춥니다.
  const viewY = y - distance * VIEW_DROP_PER_DISTANCE;

  return {
    position: [
      x + Math.sin(frame.rotationY) * distance,
      viewY,
      z + Math.cos(frame.rotationY) * distance,
    ],
    target: [x, viewY, z],
  };
};

const LOADED_FRAME_COUNT = 12;

/**
 * 지금 그림을 올려둘 액자를 고릅니다. 카메라에서 가까운 액자와, 어디서나 보이는 정면 벽입니다.
 * 작품 순서로 고르면 입구에서 바로 옆에 있는 액자가 비어 보입니다.
 */
export const getLoadedFrameIndexes = (
  frames: GalleryFrame[],
  activeIndex: number,
): ReadonlySet<number> => {
  const [x, , z] = frames[activeIndex]?.position ?? [0, 0, GALLERY_ROOM.frontZ];
  const nearestIndexes = frames
    .map(({ position }, index) => ({
      distance: Math.hypot(position[0] - x, position[2] - z),
      index,
    }))
    .sort((left, right) => left.distance - right.distance)
    .slice(0, LOADED_FRAME_COUNT)
    .map(({ index }) => index);
  const endWallIndexes = frames.flatMap(({ rotationY }, index) => (rotationY === 0 ? [index] : []));

  return new Set([...nearestIndexes, ...endWallIndexes]);
};
