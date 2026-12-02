import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import type {
  RoomCamera,
  RoomFigure,
  RoomPanLimit,
  RoomSlot,
  RoomSpec,
} from '@/widgets/gallery-room/model/room-spec';

/** 방문자에게 보이는 작품과 자리입니다. 걸린 작품의 자리가 앞에 와서, 둘의 번호가 같습니다. */
export type RoomHanging = {
  items: GalleryRoomItem[];
  slots: RoomSlot[];
  works: RoomWork[];
};

export type RoomWork = { item: GalleryRoomItem; slot: RoomSlot };
export type RoomFrame = ReturnType<typeof resolveFrame>;

/** 작품이 없는 자리에 걸어 둘 빈 액자의 비율입니다. */
const EMPTY_ASPECT = 0.8;
/** 작은 액자에는 더 다가가도록 여백을 액자 크기에 맞춥니다. */
const FOCUS_MARGIN = { x: 0.12, y: 0.3 } as const;
const FIGURE_MARGIN = { x: 0.5, y: 0.34 } as const;
const MAX_OVERSHOOT = 0.08;

/**
 * 시야각의 절반에 대한 탄젠트입니다. 화면 높이의 절반이 거리의 몇 배인지입니다.
 */
const resolveTanHalfFov = ({ fov }: Pick<RoomCamera, 'fov'>) => Math.tan((fov * Math.PI) / 360);

/**
 * 값을 범위 안으로 맞춥니다.
 */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 작품을 정해 둔 자리에 겁니다. 자리가 없는 작품은 감상 화면과 글 목록에서만 봅니다.
 * 볼 수 없는 작품의 자리는 빈 자리와 구분되지 않게 빈 액자로 둡니다.
 */
export const hangWorks = (
  slots: readonly RoomSlot[],
  items: readonly GalleryRoomItem[],
): RoomHanging => {
  const itemBySlot = new Map(items.flatMap(item => (item.slotId ? [[item.slotId, item]] : [])));
  const works = slots.flatMap(slot => {
    const item = itemBySlot.get(slot.id);

    return item ? [{ item, slot }] : [];
  });
  const hung = new Set(works.map(({ item }) => item));

  return {
    items: [...hung, ...items.filter(item => !hung.has(item))],
    slots: [...works.map(({ slot }) => slot), ...slots.filter(({ id }) => !itemBySlot.has(id))],
    works,
  };
};

/**
 * 관리자가 자리를 정하지 않는 관의 작품을 앞자리부터 차례로 겁니다. 자리보다 많은 작품은 벽 밖에 둡니다.
 *
 * @param slots 방의 자리입니다. 순서가 거는 순서입니다.
 * @param items 보여줄 작품입니다.
 * @returns 같은 순서의 작품에 자리를 붙인 목록입니다.
 */
export const assignSlotsInOrder = (
  slots: readonly RoomSlot[],
  items: readonly GalleryRoomItem[],
): GalleryRoomItem[] => items.map((item, index) => ({ ...item, slotId: slots[index]?.id ?? null }));

/**
 * 방 전체를 보는 거리입니다. 가로 화면은 방의 폭에, 세로 화면은 높이에 맞춥니다.
 */
export const resolveOverviewDistance = (
  { camera, halfExtents }: Pick<RoomSpec, 'camera' | 'halfExtents'>,
  aspect: number,
  zoom: number,
) => {
  const tanHalfFov = resolveTanHalfFov(camera);

  return (
    Math.min(halfExtents.width / (tanHalfFov * aspect), halfExtents.height / tanHalfFov) / zoom
  );
};

/**
 * 작품의 비율에 맞춘 액자입니다. 여백의 폭은 어느 쪽이나 같고, 작품을 자르지 않습니다.
 */
export const resolveFrame = (
  { position: [x, y, z], size, style }: RoomSlot,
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
  camera: Pick<RoomCamera, 'fov'>,
  { height, width }: Pick<RoomFrame, 'height' | 'width'>,
  aspect: number,
) => {
  const tanHalfFov = resolveTanHalfFov(camera);

  return Math.max(
    (height * (0.5 + FOCUS_MARGIN.y)) / tanHalfFov,
    (width * (0.5 + FOCUS_MARGIN.x)) / (tanHalfFov * aspect),
  );
};

/**
 * 피규어를 눈높이에서 보는 거리입니다.
 */
export const resolveFigureDistance = (
  camera: Pick<RoomCamera, 'fov'>,
  { height, width }: Pick<RoomFigure, 'height' | 'width'>,
  aspect: number,
) => {
  const tanHalfFov = resolveTanHalfFov(camera);

  return Math.max(
    (height * (0.5 + FIGURE_MARGIN.y)) / tanHalfFov,
    (width * (0.5 + FIGURE_MARGIN.x)) / (tanHalfFov * aspect),
  );
};

/**
 * 카메라에서 이 거리까지의 파티션과 액자를 걷어냅니다. 가리는 것이 없으면 0입니다.
 */
export const resolveCutDistance = ({ clearance }: Pick<RoomSlot, 'clearance'>, distance: number) =>
  Math.max(0, distance - clearance);

/**
 * 끌어서 옮긴 시선을 방 안에 붙잡아 둡니다.
 */
export const clampPan = ({ maxX, maxZ, minX, minZ }: RoomPanLimit, x: number, z: number) => ({
  x: clamp(x, minX, maxX),
  z: clamp(z, minZ, maxZ),
});

/**
 * 보고 있는 방향을 기준으로 바닥 위를 움직입니다. `right`는 오른쪽, `back`은 카메라 쪽입니다.
 */
export const moveOnFloor = (
  panLimit: RoomPanLimit,
  target: { x: number; z: number },
  right: number,
  back: number,
  yaw: number,
) =>
  clampPan(
    panLimit,
    target.x + right * Math.cos(yaw) + back * Math.sin(yaw),
    target.z - right * Math.sin(yaw) + back * Math.cos(yaw),
  );

/**
 * 좌우로 돌린 각도를 허용 범위로 맞춥니다.
 */
export const clampYaw = (yaw: number, limit: number) => clamp(yaw, -limit, limit);

/**
 * 끄는 동안의 각도입니다. 끝을 넘으면 조금만 따라가, 벽에 부딪힌 듯 뚝 멈추지 않습니다.
 */
export const resistYaw = (yaw: number, limit: number) => {
  const inside = clampYaw(yaw, limit);
  const excess = yaw - inside;

  return inside + Math.sign(excess) * MAX_OVERSHOOT * (1 - Math.exp(-Math.abs(excess)));
};

/**
 * 확대 배율을 허용 범위로 맞춥니다.
 */
export const clampZoom = (
  { maxZoom, minZoom }: Pick<RoomCamera, 'maxZoom' | 'minZoom'>,
  zoom: number,
) => clamp(zoom, minZoom, maxZoom);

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
