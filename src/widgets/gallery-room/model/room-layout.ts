import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import type {
  RoomCamera,
  RoomFigure,
  RoomPanLimit,
  RoomSlot,
  RoomSpec,
} from '@/widgets/gallery-room/model/room-spec';
import { ROOM_FIGURE_SCALE } from '@/widgets/gallery-room/model/room-walk';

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
/** 방이 다 보일 때도 걷는 느낌이 나게 카메라가 옆으로 따라가는 거리(m)입니다. */
const FOLLOW_SLACK = 0.7;
/** 로비와 같은 시선으로 걷되 방의 가구와 같은 비율로 앞을 봅니다. */
const LOOK_AHEAD = WALK_CAMERA.ahead * ROOM_FIGURE_SCALE;
/** 걷는 사람의 몸이 화면 옆에 잘리지 않게 남기는 폭(m)입니다. */
const WALKER_MARGIN = 0.3;
/** 30도 렌즈에 키 1.16m인 캐릭터의 머리와 발이 여유 있게 들어오는 가장 가까운 거리(m)입니다. */
const CLOSE_DISTANCE = 2.85;
/** 가까워지면 방 중심에서 몸통으로 시선을 옮깁니다. */
const CLOSE_HEIGHT = 0.66;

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
 * 작품 감상에 쓰는 렌즈를 유지하고, 로비와 같은 비율로 캐릭터가 보이도록 거리를 환산합니다.
 * 방에 들어서는 동안은 걸을 때보다 5% 넓게 보여 줍니다.
 */
export const resolveRoomWalkZoom = (
  spec: Pick<RoomSpec, 'camera' | 'halfExtents'>,
  aspect: number,
  walking: boolean,
) => {
  const fov = aspect < 1 ? WALK_CAMERA.fov.portrait : WALK_CAMERA.fov.landscape;
  const depth = (WALK_CAMERA.distance - WALK_CAMERA.ahead) * ROOM_FIGURE_SCALE;
  const distance =
    (depth * resolveTanHalfFov({ fov })) / resolveTanHalfFov(spec.camera) + LOOK_AHEAD;
  return resolveOverviewDistance(spec, aspect, 1) / (distance * (walking ? 1 : 1.05));
};

/**
 * 작품의 비율에 맞춘 액자입니다. 여백의 폭은 어느 쪽이나 같고, 작품을 자르지 않습니다.
 * 칸의 비율이 정해진 자리(`slot.aspect`)는 그 칸을 채웁니다.
 */
export const resolveFrame = (
  { aspect: slotAspect, position: [x, y, z], size, style }: RoomSlot,
  artAspect: number = EMPTY_ASPECT,
) => {
  // 칸의 비율이 정해진 자리는 작품의 비율과 상관없이 칸을 채웁니다.
  const aspect = slotAspect ?? artAspect;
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
 * 옮긴 시선을 방 안에 붙잡아 둡니다.
 */
export const clampPan = ({ maxX, maxZ, minX, minZ }: RoomPanLimit, x: number, z: number) => ({
  x: clamp(x, minX, maxX),
  z: clamp(z, minZ, maxZ),
});

/**
 * 걷는 사람을 따라 바라볼 바닥의 점입니다. 방이 한눈에 보이면 조금만, 화면이 좁거나 확대했으면 끝까지 따라갑니다.
 *
 * @param spec 방입니다.
 * @param walker 걷는 사람의 자리입니다.
 * @param view 카메라의 거리, 상하·좌우 각도와 화면 비율입니다.
 * @returns 카메라가 바라볼 바닥의 점입니다.
 */
export const resolveFollowTarget = (
  {
    camera,
    halfExtents,
    panLimit,
    walk: { doorway, nook, spawn },
  }: Pick<RoomSpec, 'camera' | 'halfExtents' | 'panLimit' | 'walk'>,
  { x, z }: { x: number; z: number },
  {
    aspect,
    distance,
    pitch,
    yaw,
  }: { aspect: number; distance: number; pitch: number; yaw: number },
) => {
  const [homeX, homeY] = camera.home;
  const halfWidthPerMeter = resolveTanHalfFov(camera) * aspect;
  const visibleHalfWidth = halfWidthPerMeter * distance;
  const roam = Math.max(0, halfExtents.width - visibleHalfWidth) + FOLLOW_SLACK;

  const followedX = homeX + clamp(x - homeX, -roam, roam);

  const target = clampPan(
    panLimit,
    nook && x > nook.from ? Math.max(followedX, nook.lookAt) : followedX,
    z - LOOK_AHEAD,
  );

  // 폰에서 확대하면 화면이 방의 한계보다 좁습니다. 벽 쪽으로 걸어도 화면 안에 남게, 벗어난 만큼 더 따라갑니다.
  const [cosYaw, sinYaw] = [Math.cos(yaw), Math.sin(yaw)];
  const across = (x - target.x) * cosYaw - (z - target.z) * sinYaw;
  const closer = (x - target.x) * sinYaw + (z - target.z) * cosYaw;
  const reach = Math.max(0, halfWidthPerMeter * (distance - closer) - WALKER_MARGIN);
  const excess = across - clamp(across, -reach, reach);

  // 기본 구도는 유지하되, 가까이 당기거나 위에서 내려다볼수록 입구 모서리까지 따라갑니다.
  // 세로 화면은 전경을 더 멀리서 시작하고 조이스틱 위에 안내가 떠서 더 일찍 몸통을 따라갑니다.
  const portrait = clamp((1 - aspect) * 2, 0, 1);
  const start = 7.5 + 3.5 * portrait;
  const end = 4 + 1.5 * portrait;
  const close = (start - distance) / (start - end);
  const overhead = (pitch - camera.pitch) / (Math.PI / 4 - camera.pitch);
  // 처음 들어온 구도는 그대로 두고, 문간으로 갈수록 사람을 따라가 문간 안이 보이게 합니다.
  const entrance = (z - spawn.z) / (doorway.from - spawn.z);
  const t = clamp(Math.max(close, overhead, entrance), 0, 1);
  const follow = t * t * (3 - 2 * t);
  const wideX = target.x + excess * cosYaw;
  const wideZ = target.z - excess * sinYaw;

  return {
    // 세로로 들고 옆으로 달릴 때는 남은 화면 폭이 좁아 몸의 가로 위치를 바로 따라갑니다.
    x: wideX + (x - wideX) * Math.max(portrait, follow),
    y: homeY + (CLOSE_HEIGHT - homeY) * follow,
    z: wideZ + (z - wideZ) * follow,
  };
};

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
 * 첫 구도가 먼 세로 화면에서도 가로 화면과 같은 거리까지 다가가도록 확대 한계를 구합니다.
 */
export const clampZoom = (
  spec: Pick<RoomSpec, 'camera' | 'halfExtents'>,
  aspect: number,
  zoom: number,
) =>
  clamp(
    zoom,
    spec.camera.minZoom,
    Math.max(1, resolveOverviewDistance(spec, aspect, 1) / CLOSE_DISTANCE),
  );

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
