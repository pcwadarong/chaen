import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { Doorway } from '@/entities/walker/model/doorway';
import { WALK_CAMERA } from '@/entities/walker/model/walk-camera';
import type {
  LinearColor,
  RoomBackdrop,
  RoomBounds,
  RoomFinish,
  RoomLighting,
  RoomMap,
  RoomSolid,
  RoomTime,
} from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';

/**
 * 따라가는 카메라가 바라보는 점입니다. 캐릭터의 가슴 높이에서 조금 앞입니다.
 * 옆벽과 창틀이 화면을 덮지 않게 홀의 가운데로 당기고, 폭이 좁은 세로 화면은 캐릭터가 벗어나지 않게 덜 당깁니다.
 */
const FOLLOW = WALK_CAMERA.side;

/** 첫 구도에 더하는 상하 각도(라디안)와 확대 배율입니다. */
type LobbyLook = { tilt: number; zoom: number };
const HOME = { tilt: 0, zoom: 1 };
const MAX_ZOOM = 2;
const LOOK_UP = 0.16;

/** 경계에서 반대로 끌 때 바로 반응하도록 입력 목표 자체를 제한합니다. */
export const clampLobbyLook = ({ tilt, zoom }: LobbyLook, isFollowed: boolean): LobbyLook => ({
  tilt: Math.max(-LOOK_UP, Math.min(isFollowed ? 0.5 : 0.3, tilt)),
  zoom: Math.max(0.88, Math.min(MAX_ZOOM, zoom)),
});

/** 축에 나란한 상자입니다. */
type LobbyBox = { max: Point; min: Point };

/** 2층 뒷벽의 아치 문입니다. 하나가 관 하나로 이어집니다. */
export type LobbyDoor = {
  hallId: GalleryHallId;
  /** 문 위 이름판의 한가운데입니다. */
  label: Point;
  /** 누를 자리입니다. 문틀과 이름판까지 덮습니다. */
  pick: LobbyBox;
};

export type LobbyCamera = {
  far: number;
  /** 세로 시야각(도)입니다. 세로 화면은 좁아, 문 셋이 다 들어오게 넓게 봅니다. */
  fov: { landscape: number; portrait: number };
  /** 가로 화면에 담을 반폭과 반높이입니다. */
  halfExtents: { height: number; width: number };
  /** 좌우로 고개를 돌릴 수 있는 각도(라디안)입니다. 세로 화면은 매표소를 보려고 더 돌아봅니다. */
  maxYaw: { landscape: number; portrait: number };
  near: number;
  /** 내려다보는 각도(라디안)입니다. */
  pitch: number;
  /** 바라보는 한 점입니다. */
  target: Point;
  /** 걷는 캐릭터를 뒤에서 따라갈 때의 값입니다. */
  walk: {
    /** 바라보는 점에서 물러난 거리입니다. */
    distance: number;
    fov: { landscape: number; portrait: number };
    /** 옆벽을 뚫고 나가지 않게, 카메라가 이보다 옆으로 가지 않습니다. */
    maxX: number;
    maxYaw: number;
    pitch: number;
  };
};

/** 로비에서 걷는 데 필요한 값입니다. */
export type LobbyWalk = {
  /** 마을로 나가는 문간입니다. 빨간 카펫이 이 안까지 이어집니다. */
  doorway: Doorway;
  /** 관리자가 닫은 문 앞의 줄입니다. 문의 가운데가 원점입니다. */
  rope: { halfX: number; halfZ: number; z: number };
  /** 두 층에서 함께 막힙니다. 한 자리에는 바닥이 하나뿐이라 층을 나누지 않습니다. */
  solids: readonly RoomSolid[];
  spawn: { x: number; z: number };
  /** 계단입니다. `foot`에서 `top`(z)까지 오르면 2층입니다. */
  stairs: { foot: number; halfWidth: number; rise: number; run: number; top: number };
};

/**
 * 갤러리 로비입니다. 2층 뒷벽에 관마다 아치 문이 있고, 1층 왼쪽에 매표소가 있습니다.
 *
 * 모델의 메시 이름이 재질을 정합니다. `props__<칠>`은 `finishes`의 칠을 더하고, `focus_<관 또는 booth>`는 고른 것의
 * 테두리입니다. `chandelier__metal`과 `glow_chandelier`는 2층에서 걷어내는 샹들리에입니다. 문은 상태마다 다른 메시를 보입니다. `door_open__<칠>_<관>`과 `glow_hall_<관>`(문 안쪽을 가리는 뒤판)은 열린 문,
 * `door_shut__<칠>_<관>`과 `glow_door_<관>`(유리)은 닫힌 문, `rope_<관>`은 관리자가 닫은 문 앞의 줄입니다.
 */
export type LobbySpec = {
  assets: { maps: Readonly<Record<'grain' | 'tile' | 'weave', RoomMap>>; model: string };
  /** 양쪽 창밖에 세우는 같은 그림입니다. */
  backdrop: { maps: Readonly<Record<RoomTime, string>>; panels: readonly RoomBackdrop[] };
  background: string;
  /** `stand`는 계산대 앞에 서는 자리입니다. */
  booth: { pick: LobbyBox; stand: { x: number; z: number } };
  bounds: RoomBounds;
  camera: LobbyCamera;
  doors: readonly LobbyDoor[];
  finishes: Readonly<Record<string, RoomFinish>>;
  floor: { color: string; tileMeters: number };
  /** 빛을 받지 않고 제 색으로 빛나는 것의 색입니다. `door`는 닫힌 문의 유리, `hall`은 열린 문의 안쪽입니다. */
  glows: {
    door: Readonly<Record<Exclude<LobbyDoorAccess, 'open'>, string>>;
    globe: string;
    hall: string;
    shade: string;
  };
  label: { color: string; height: number; width: number };
  lighting: RoomLighting;
  /** 바닥에 비칠 로비를 찍는 자리입니다. */
  reflectionOrigin: Point;
  /** 바닥이 로비를 되비추는 세기입니다. */
  shine: number;
  sky: LinearColor;
  ground: LinearColor;
  walk: LobbyWalk;
};

/**
 * 방문자에게 문이 어떤지입니다. 코드가 있어 들어갈 수 있으면 `open`(활짝 열린 문), 코드가 없으면 `locked`(불 켜진 닫힌 문),
 * 관리자가 닫아 어떤 코드로도 못 들어가면 `closed`(불 꺼진 문과 줄)입니다.
 */
export type LobbyDoorAccess = 'closed' | 'locked' | 'open';

/** 로비에서 고를 수 있는 것입니다. */
export type LobbyTarget =
  | { access: 'locked' | 'open'; door: LobbyDoor; kind: 'door' }
  | { kind: 'booth' };

/**
 * 고를 수 있는 것을 왼쪽부터 늘어놓습니다. 매표소가 맨 왼쪽이고, 관리자가 닫은 문은 뺍니다.
 *
 * @param doors 로비의 문입니다. 왼쪽부터입니다.
 * @param accessOf 관마다 방문자에게 문이 어떤지입니다. 모르는 관은 닫힌 것으로 봅니다.
 * @returns 매표소와 문들입니다.
 */
export const listLobbyTargets = (
  doors: readonly LobbyDoor[],
  accessOf: (hallId: GalleryHallId) => LobbyDoorAccess | undefined,
): LobbyTarget[] => [
  { kind: 'booth' },
  ...doors.flatMap(door => {
    const access = accessOf(door.hallId) ?? 'closed';

    return access === 'closed' ? [] : [{ access, door, kind: 'door' as const }];
  }),
];

/**
 * 고개를 돌린 각도를 화면에 맞는 한계 안으로 맞춥니다.
 *
 * @param camera 로비의 카메라입니다.
 * @param aspect 화면의 가로/세로입니다.
 * @param yaw 돌리려는 각도입니다. 양수면 왼쪽을 봅니다.
 * @returns 돌릴 수 있는 각도입니다.
 */
export const clampLobbyYaw = ({ maxYaw }: LobbyCamera, aspect: number, yaw: number) => {
  const limit = aspect < 1 ? maxYaw.portrait : maxYaw.landscape;

  return Math.min(limit, Math.max(-limit, yaw));
};

/**
 * 카메라의 자리와 바라보는 점을 구합니다. 카메라는 홀 앞에 서서 고개만 돌립니다.
 * 가로 화면은 홀의 폭과 높이가 모두 들어오게 물러나고, 세로 화면은 같은 자리에서 시야각만 넓힙니다.
 *
 * @param camera 로비의 카메라입니다.
 * @param aspect 화면의 가로/세로입니다.
 * @param yaw 고개를 돌린 각도입니다.
 * @param look 전경에서 위아래를 둘러보고 확대할 양입니다.
 * @returns 카메라의 자리, 바라보는 점, 세로 시야각(도)입니다.
 */
export const resolveLobbyCamera = (
  camera: LobbyCamera,
  aspect: number,
  yaw: number,
  look: LobbyLook = HOME,
): { fov: number; position: Point; target: Point } => {
  const { fov, halfExtents, pitch, target } = camera;
  const slope = Math.tan((fov.landscape * Math.PI) / 360);
  const distance = Math.max(
    halfExtents.height / slope,
    aspect < 1 ? 0 : halfExtents.width / (slope * aspect),
  );
  const [x, y, z] = target;
  const ahead = Math.cos(pitch) * distance;
  const position: Point = [x, y + Math.sin(pitch) * distance, z + ahead];
  const turn = clampLobbyYaw(camera, aspect, yaw);
  const { zoom, tilt } = clampLobbyLook(look, false);
  const base = aspect < 1 ? fov.portrait : fov.landscape;
  // 로비 모델 앞쪽(z=12)은 열려 있습니다. 화면 위아래가 천장과 바닥의 끝을 벗어나지 않게 합니다.
  const front = Math.max(0, position[2] - 12) / Math.cos(turn);
  const up = Math.atan2(7.2 - position[1], front);
  const down = Math.atan2(position[1], front);
  const half = Math.min(
    Math.atan(Math.tan((base * Math.PI) / 360) / zoom),
    up + pitch,
    down - pitch,
  );
  const angle = Math.min(down - half, Math.max(half - up, pitch + tilt));

  return {
    fov: zoom === 1 ? base : (half * 360) / Math.PI,
    position,
    target: [
      x - Math.sin(turn) * ahead,
      y + ahead * (Math.tan(pitch) - Math.tan(angle)),
      position[2] - Math.cos(turn) * ahead,
    ],
  };
};

/**
 * 걷는 캐릭터를 뒤에서 따라가는 카메라입니다. 캐릭터가 화면 아래쪽에 서고 앞이 넓게 보입니다.
 *
 * @param camera 로비의 카메라입니다.
 * @param aspect 화면의 가로/세로입니다.
 * @param yaw 캐릭터의 둘레로 돌린 각도입니다. 양수면 왼쪽을 봅니다.
 * @param feet 캐릭터가 선 자리입니다.
 * @param look 확대할수록 캐릭터를 화면 가운데로 옮기고 거리를 좁힙니다.
 * @returns 카메라의 자리, 바라보는 점, 세로 시야각(도)입니다.
 */
export const resolveWalkCamera = (
  { walk }: LobbyCamera,
  aspect: number,
  yaw: number,
  [x, y, z]: Point,
  look: LobbyLook = HOME,
): ReturnType<typeof resolveLobbyCamera> => {
  const { fov, maxX, maxYaw } = walk;
  const { tilt, zoom } = clampLobbyLook(look, true);
  const distance = walk.distance / zoom;
  const center = Math.max(0, (zoom - 1) / (MAX_ZOOM - 1));
  const turn = Math.min(maxYaw, Math.max(-maxYaw, yaw));
  const isPortrait = aspect < 1;
  const side = isPortrait ? FOLLOW.portrait : FOLLOW.landscape;
  const target: Point = [
    x * (side + (1 - side) * center),
    y + WALK_CAMERA.above - 0.42 * center,
    z - WALK_CAMERA.ahead * (1 - center),
  ];
  // 2층에서도 들보 아래에서만 회전하고, 발밑으로 내려가지 않습니다.
  const ceiling = Math.asin(Math.min(1, (6.1 - target[1]) / distance));
  const pitch = Math.min(ceiling, Math.max(0.03, walk.pitch + tilt));
  const away = Math.cos(pitch) * distance;

  return {
    fov: isPortrait ? fov.portrait : fov.landscape,
    position: [
      Math.min(maxX, Math.max(-maxX, target[0] + Math.sin(turn) * away)),
      target[1] + Math.sin(pitch) * distance,
      target[2] + Math.cos(turn) * away,
    ],
    target,
  };
};

/**
 * 홀 전체를 보는 카메라에서 따라가는 카메라로 옮겨 가는 중간입니다.
 *
 * @param from 떠나는 카메라입니다.
 * @param to 다가갈 카메라입니다.
 * @param amount 0이면 `from`, 1이면 `to`입니다.
 */
export const mixLobbyCameras = (
  from: ReturnType<typeof resolveLobbyCamera>,
  to: ReturnType<typeof resolveLobbyCamera>,
  amount: number,
): ReturnType<typeof resolveLobbyCamera> => {
  const mix = (start: number, end: number) => start + (end - start) * amount;
  const mixPoints = (start: Point, end: Point): Point => [
    mix(start[0], end[0]),
    mix(start[1], end[1]),
    mix(start[2], end[2]),
  ];

  return {
    fov: mix(from.fov, to.fov),
    position: mixPoints(from.position, to.position),
    target: mixPoints(from.target, to.target),
  };
};

/**
 * 첫걸음 전에도 확대하면 캐릭터에게 다가갑니다. 위쪽 문을 보려고 고개를 들면 전경에서 확대합니다.
 * 걷기 시작하면 남은 거리만큼만 따라가는 구도로 옮겨 갑니다.
 */
export const resolveLobbyView = (
  camera: LobbyCamera,
  aspect: number,
  yaw: number,
  feet: Point,
  look: LobbyLook,
  closeness: number,
) => {
  const { tilt, zoom } = clampLobbyLook(look, true);
  const doors = Math.max(0, -tilt / LOOK_UP);
  const towardWalker = Math.max(0, (zoom - 1) / (MAX_ZOOM - 1)) * (1 - doors);
  const overviewZoom = zoom <= 1 ? zoom : 1 + (zoom - 1) * doors;

  return mixLobbyCameras(
    resolveLobbyCamera(camera, aspect, yaw, { tilt, zoom: overviewZoom }),
    resolveWalkCamera(camera, aspect, yaw, feet, look),
    closeness + (1 - closeness) * towardWalker,
  );
};
