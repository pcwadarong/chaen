import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type {
  LinearColor,
  RoomBackdrop,
  RoomBounds,
  RoomFinish,
  RoomLighting,
  RoomMap,
  RoomTime,
} from '@/widgets/gallery-room/model/room-spec';
import type { Point } from '@/widgets/gallery-room/model/room-view';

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
};

/**
 * 갤러리 로비입니다. 2층 뒷벽에 관마다 아치 문이 있고, 1층 왼쪽에 매표소가 있습니다.
 *
 * 모델의 메시 이름이 재질을 정합니다. `props__<칠>`은 `finishes`의 칠을 더하고, `glow_door_<관>`은 문의 유리,
 * `rope_<관>`은 들어갈 수 없는 문 앞의 줄, `focus_<관 또는 booth>`는 고른 것의 테두리입니다.
 */
export type LobbySpec = {
  assets: { maps: Readonly<Record<'grain' | 'tile' | 'weave', RoomMap>>; model: string };
  /** 양쪽 창밖에 세우는 같은 그림입니다. */
  backdrop: { maps: Readonly<Record<RoomTime, string>>; panels: readonly RoomBackdrop[] };
  background: string;
  booth: { pick: LobbyBox };
  bounds: RoomBounds;
  camera: LobbyCamera;
  doors: readonly LobbyDoor[];
  finishes: Readonly<Record<string, RoomFinish>>;
  floor: { color: string; tileMeters: number };
  /** 빛을 받지 않고 제 색으로 빛나는 것의 색입니다. 문의 유리는 들어갈 수 있을 때만 밝습니다. */
  glows: { door: Readonly<Record<LobbyDoorAccess, string>>; globe: string; shade: string };
  label: { color: string; height: number; width: number };
  lighting: RoomLighting;
  /** 바닥에 비칠 로비를 찍는 자리입니다. */
  reflectionOrigin: Point;
  /** 바닥이 로비를 되비추는 세기입니다. */
  shine: number;
  sky: LinearColor;
  ground: LinearColor;
};

/**
 * 방문자에게 문이 어떤지입니다. 코드가 있어 들어갈 수 있으면 `open`, 코드가 없으면 `locked`(줄과 입장 코드 창),
 * 관리자가 닫아 어떤 코드로도 못 들어가면 `closed`(불 꺼진 문)입니다.
 */
export type LobbyDoorAccess = 'closed' | 'locked' | 'open';

/** 로비에서 고를 수 있는 것입니다. */
export type LobbyTarget =
  | { access: 'locked' | 'open'; door: LobbyDoor; kind: 'door' }
  | { kind: 'booth' };

/**
 * 고를 수 있는 것을 방향키로 넘기는 순서대로 늘어놓습니다. 매표소가 맨 왼쪽이고, 관리자가 닫은 문은 뺍니다.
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
 * 방향키로 이웃한 것을 고릅니다. 끝에서는 반대쪽 끝으로 넘어갑니다.
 *
 * @param index 지금 고른 번호입니다. 고르지 않았으면 -1이고, 그때는 처음이나 끝에서 시작합니다.
 * @param step 오른쪽이면 1, 왼쪽이면 -1입니다.
 * @param count 고를 수 있는 것의 수입니다.
 * @returns 다음 번호입니다.
 */
export const resolveNextLobbyIndex = (index: number, step: -1 | 1, count: number) => {
  if (index < 0) return step === 1 ? 0 : count - 1;

  return (index + step + count) % count;
};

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
 * @returns 카메라의 자리, 바라보는 점, 세로 시야각(도)입니다.
 */
export const resolveLobbyCamera = (
  camera: LobbyCamera,
  aspect: number,
  yaw: number,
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

  return {
    fov: aspect < 1 ? fov.portrait : fov.landscape,
    position,
    target: [x - Math.sin(turn) * ahead, y, position[2] - Math.cos(turn) * ahead],
  };
};
