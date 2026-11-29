import type { GalleryRoomItem } from '@/entities/gallery/model/schema';

export const GALLERY_ROOM = {
  eyeHeight: 1.65,
  fov: 50,
  frontZ: 3.4,
  halfWidth: 4.5,
  height: 4.4,
} as const;

const FRAME_HEIGHT = 2;
const FRAME_MAX_WIDTH = 3.2;
const FRAME_GAP = 1.5;
const FRAME_CENTER_Y = 1.85;
const EMPTY_FRAME_ASPECT = 4 / 3;
const MIN_ROOM_DEPTH = 11;
const EMPTY_FRAME_COUNT = 6;
const FRAME_HEIGHT_MARGIN = 1.55;
const FRAME_WIDTH_MARGIN = 1.3;
const VIEW_DROP_PER_DISTANCE = 0.09;
const WALL_CLEARANCE = 0.8;

export type GalleryFrame = {
  height: number;
  item: GalleryRoomItem | null;
  position: [number, number, number];
  rotationY: number;
  width: number;
};

export type GalleryRoomLayout = { depth: number; frames: GalleryFrame[] };

/**
 * 작품 비율을 유지하면서 벽에 걸 수 있는 크기로 맞춥니다.
 */
const resolveFrameSize = (aspect: number) => {
  const width = Math.min(FRAME_HEIGHT * aspect, FRAME_MAX_WIDTH);

  return { height: width / aspect, width };
};

/**
 * 작품을 복도 왼쪽과 오른쪽 벽에 번갈아 겁니다. 작품이 많아지면 복도가 길어집니다.
 * 작품이 없으면 빈 액자를 걸어 방의 모습을 유지합니다.
 */
export const createGalleryRoomLayout = (items: GalleryRoomItem[]): GalleryRoomLayout => {
  const slots: (GalleryRoomItem | null)[] =
    items.length > 0 ? items : Array.from({ length: EMPTY_FRAME_COUNT }, () => null);
  const cursorBySide = { left: 0, right: 0 };

  const frames = slots.map((item, index): GalleryFrame => {
    const side = index % 2 === 0 ? 'left' : 'right';
    const { height, width } = resolveFrameSize(item?.aspect ?? EMPTY_FRAME_ASPECT);
    const z = -(cursorBySide[side] + width / 2);
    cursorBySide[side] += width + FRAME_GAP;

    return {
      height,
      item,
      position: [
        side === 'left' ? -GALLERY_ROOM.halfWidth : GALLERY_ROOM.halfWidth,
        FRAME_CENTER_Y,
        z,
      ],
      rotationY: side === 'left' ? Math.PI / 2 : -Math.PI / 2,
      width,
    };
  });

  return { depth: Math.max(MIN_ROOM_DEPTH, cursorBySide.left, cursorBySide.right), frames };
};

type CameraStop = { position: [number, number, number]; target: [number, number, number] };

/**
 * 액자 하나가 화면에 다 들어오는 카메라 위치를 계산합니다. 액자가 없으면 입구에서 본 전경입니다.
 */
export const resolveCameraStop = (
  frame: GalleryFrame | undefined,
  viewportAspect: number,
): CameraStop => {
  if (!frame) {
    return {
      position: [0, GALLERY_ROOM.eyeHeight, GALLERY_ROOM.frontZ - 0.4],
      target: [0, GALLERY_ROOM.eyeHeight, -8],
    };
  }

  const [x, y, z] = frame.position;
  const visibleHeightPerDistance = 2 * Math.tan((GALLERY_ROOM.fov * Math.PI) / 360);
  const distance = Math.min(
    Math.max(
      (frame.height * FRAME_HEIGHT_MARGIN) / visibleHeightPerDistance,
      (frame.width * FRAME_WIDTH_MARGIN) / (visibleHeightPerDistance * viewportAspect),
    ),
    GALLERY_ROOM.halfWidth * 2 - WALL_CLEARANCE,
  );

  // 화면 아래의 조작 패널이 그림을 가리지 않도록 시선을 조금 낮춥니다.
  const viewY = y - distance * VIEW_DROP_PER_DISTANCE;

  return { position: [x - Math.sign(x) * distance, viewY, z], target: [x, viewY, z] };
};
