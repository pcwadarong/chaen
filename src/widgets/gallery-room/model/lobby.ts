import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { BakedSceneSpec } from '@/widgets/gallery-room/model/room-spec';

type Vector3Tuple = readonly [x: number, y: number, z: number];

/** 벽에 붙는 글자판입니다. 앱이 그려 언어마다 바꿉니다. */
export type LobbyText = {
  /** 글자 색입니다. */
  color: string;
  /** 글자판의 높이입니다. 폭은 글자 길이를 따릅니다. */
  height: number;
  /** 있으면 이 색의 둥근 판 위에 씁니다. 없으면 벽에 바로 씁니다. */
  plate?: string;
  /** 글자판의 가운데입니다. */
  position: Vector3Tuple;
  /** 글자판이 보는 쪽입니다. 0이면 방문자(카메라) 쪽입니다. */
  rotationY: number;
};

/** 2층 뒷벽의 아치 문입니다. 하나가 관 하나로 이어집니다. */
export type LobbyDoor = {
  /** 아치 문 바닥의 가운데입니다. */
  bottom: Vector3Tuple;
  hallId: GalleryHallId;
  height: number;
  /** 문 위 이름판입니다. */
  label: LobbyText;
  /** 이름판의 번호입니다. 이름보다 먼저 읽힙니다. */
  number: string;
  width: number;
};

/** 들어갈 수 없는 문 앞에 치는 줄입니다. 방문자마다 달라 굽지 않고 앱이 그립니다. */
export type LobbyRope = {
  /** 문에서 앞으로 떨어진 거리입니다. */
  offset: number;
  postColor: string;
  postHeight: number;
  ropeColor: string;
  /** 줄의 가운데가 처지는 깊이입니다. */
  sag: number;
};

/** 구운 장면이 오기 전, 자리만 잡아 보여주는 바탕입니다. 모델이 오면 그리지 않습니다. */
export type LobbyShell = {
  /** 1층 바닥에서 2층 바닥까지입니다. 2층은 뒷벽에서 앞(`front`)까지 걸칩니다. */
  mezzanine: { front: number; height: number };
  /** 가운데 계단입니다. 1층의 앞끝(`front`)에서 2층의 앞끝까지 오릅니다. */
  stairs: { front: number; width: number };
  /** 홀의 폭, 뒷벽, 천장 높이입니다. */
  width: number;
  back: number;
  height: number;
};

/**
 * 갤러리 로비입니다. 넓은 홀의 2층 뒷벽에 관마다 아치 문이 있고, 1층 왼쪽에 매표소가 있습니다.
 * 걸어 다니지 않고, 정면에서 조금씩 좌우로 둘러보기만 합니다.
 */
export type LobbySpec = {
  background: string;
  /** 매표소입니다. 누를 자리와 그 위 간판입니다. */
  booth: { center: Vector3Tuple; sign: LobbyText; size: Vector3Tuple };
  camera: {
    far: number;
    fov: number;
    /** 홀 전체를 한 화면에 담을 때 맞추는 반폭과 반높이입니다. */
    halfExtents: { height: number; width: number };
    /** 좌우로 둘러볼 수 있는 각도입니다. */
    maxYaw: number;
    near: number;
    /** 거의 수평으로, 조금 내려다봅니다. */
    pitch: number;
    /** 바라보는 한 점입니다. */
    target: Vector3Tuple;
  };
  doors: readonly LobbyDoor[];
  id: string;
  rope: LobbyRope;
  /** 구운 장면입니다. 아직 없으면 `shell`로 자리만 잡아 그립니다. */
  scene?: BakedSceneSpec;
  shell: LobbyShell;
  /** 계단 옆 아래층 벽의 안내판입니다. */
  sign: LobbyText;
};

/** 로비에서 고를 수 있는 것입니다. 문은 왼쪽부터, 매표소가 맨 뒤입니다. */
export type LobbyTarget = { door: LobbyDoor; isOpen: boolean; kind: 'door' } | { kind: 'booth' };

/**
 * 블렌더의 (x, y, z)를 앱의 (x, z, -y)로 옮깁니다. 방 파일의 좌표를 그대로 붙여 넣으려고 씁니다.
 *
 * @param point 블렌더 좌표입니다. y가 안쪽, z가 위입니다.
 * @returns 앱 좌표입니다. y가 위, z가 방문자 쪽입니다.
 */
export const fromBlender = ([x, y, z]: Vector3Tuple): Vector3Tuple => [x, z, -y];

/**
 * 고를 수 있는 것을 키보드로 넘기는 순서대로 늘어놓습니다. 화면 왼쪽부터입니다.
 *
 * @param spec 로비입니다.
 * @param openHallIds 방문자가 들어갈 수 있는 관입니다.
 * @returns 문들과 매표소입니다.
 */
export const listLobbyTargets = (
  { doors }: Pick<LobbySpec, 'doors'>,
  openHallIds: ReadonlySet<GalleryHallId>,
): LobbyTarget[] => [
  ...[...doors]
    .sort((left, right) => left.bottom[0] - right.bottom[0])
    .map(door => ({ door, isOpen: openHallIds.has(door.hallId), kind: 'door' as const })),
  { kind: 'booth' },
];

/**
 * 키보드로 이웃한 것을 고릅니다. 끝에서는 반대쪽 끝으로 넘어갑니다. 아무것도 고르지 않았으면 처음이나 끝에서 시작합니다.
 *
 * @param index 지금 고른 번호입니다. 고르지 않았으면 -1입니다.
 * @param step 오른쪽이면 1, 왼쪽이면 -1입니다.
 * @param count 고를 수 있는 것의 수입니다.
 * @returns 다음 번호입니다.
 */
export const resolveNextLobbyIndex = (index: number, step: -1 | 1, count: number) => {
  if (count === 0) return -1;
  if (index < 0) return step === 1 ? 0 : count - 1;

  return (index + step + count) % count;
};

/**
 * 좌우로 돌린 각도에서 카메라의 자리를 구합니다. 화면 비율이 달라도 홀의 폭과 높이가 모두 들어오는 거리입니다.
 *
 * @param camera 로비의 카메라입니다.
 * @param aspect 화면의 가로/세로입니다.
 * @param yaw 좌우로 돌린 각도입니다. `maxYaw` 안으로 맞춥니다.
 * @returns 카메라의 자리와 바라보는 점입니다.
 */
export const resolveLobbyCamera = (
  camera: LobbySpec['camera'],
  aspect: number,
  yaw: number,
): { position: Vector3Tuple; target: Vector3Tuple } => {
  // 방은 한쪽만 맞춰 화면을 채우지만, 로비는 문과 매표소가 모두 보여야 해서 폭과 높이가 다 들어오게 물러납니다.
  const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);
  const distance = Math.max(
    camera.halfExtents.width / (tanHalfFov * aspect),
    camera.halfExtents.height / tanHalfFov,
  );
  const turn = Math.min(camera.maxYaw, Math.max(-camera.maxYaw, yaw));
  const [x, y, z] = camera.target;

  return {
    position: [
      x + Math.sin(turn) * Math.cos(camera.pitch) * distance,
      y + Math.sin(camera.pitch) * distance,
      z + Math.cos(turn) * Math.cos(camera.pitch) * distance,
    ],
    target: camera.target,
  };
};

/**
 * 문 앞에 칠 줄의 기둥 두 개와 처진 줄을 이루는 점들입니다. 줄은 기둥 꼭대기를 잇고 가운데가 `sag`만큼 처집니다.
 *
 * @param door 줄을 칠 문입니다.
 * @param rope 줄의 모양입니다.
 * @param segments 줄을 나눌 마디 수입니다.
 * @returns 두 기둥의 바닥 가운데와, 줄의 점들입니다.
 */
export const createRopePoints = (
  { bottom: [x, y, z], width }: Pick<LobbyDoor, 'bottom' | 'width'>,
  { offset, postHeight, sag }: Pick<LobbyRope, 'offset' | 'postHeight' | 'sag'>,
  segments = 16,
) => {
  const half = width / 2;
  const front = z + offset;

  return {
    posts: [
      [x - half, y, front],
      [x + half, y, front],
    ] as const,
    rope: Array.from({ length: segments + 1 }, (_, index) => {
      const ratio = index / segments;
      // 양끝이 0, 가운데가 1인 포물선으로 처집니다.
      const drop = 4 * ratio * (1 - ratio) * sag;

      return [x - half + ratio * width, y + postHeight - drop, front] as const;
    }),
  };
};

/**
 * 문 위 이름판의 글자입니다. 들어갈 수 없는 관은 이름을 받지 않아 번호만 씁니다.
 *
 * @param door 문입니다.
 * @param name 관 이름입니다. 들어갈 수 없으면 `null`입니다.
 * @returns 이름판에 쓸 글자입니다.
 */
export const formatDoorLabel = ({ number }: Pick<LobbyDoor, 'number'>, name: string | null) =>
  name ? `${number} ${name}` : number;
