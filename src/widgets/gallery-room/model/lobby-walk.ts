import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { Walker, WalkGround } from '@/entities/walker/model/walk';
import type { LobbyDoorAccess, LobbySpec } from '@/widgets/gallery-room/model/lobby';
import { createRoomGround } from '@/widgets/gallery-room/model/room-walk';

/** 가까이 있어 바로 쓸 수 있는 것입니다. 관은 그 관의 문이고, `exit`는 마을로 나가는 앞쪽 끝입니다. */
export type LobbyNearby = 'booth' | 'exit' | GalleryHallId | null;

/** 로비에 선 자리와 보는 쪽입니다. 로비를 다시 만들어도 이 자리에서 이어 걷습니다. */
export type LobbySpot = Pick<Walker, 'heading' | 'x' | 'z'> & {
  /** 카메라가 캐릭터를 따라가는지입니다. 걷기 전에는 홀 전체를 봅니다. */
  isFollowed: boolean;
};

/** 문의 가운데에서 옆으로, 뒷벽에서 앞으로 이만큼 안이면 문 앞입니다. */
const DOOR_REACH = { x: 1.25, z: 1.75 } as const;
const BOOTH_REACH = 1.1;
/** 안내가 깜빡이지 않게, 이미 고른 것은 이만큼 더 멀어져야 놓습니다. */
const STICKINESS = 0.15;
/** 관에서 나와 서는 자리입니다. 뒷벽에서 이만큼 앞입니다. */
const DOORSTEP = 1.1;
/** 한 단을 오르는 동안 처음 이만큼은 평평합니다. 발이 단의 모서리에 묻히지 않습니다. */
const TREAD = 0.3;

/**
 * 로비의 바닥입니다. 계단은 단마다 부드럽게 올라, 걸을 때 화면이 튀지 않습니다.
 *
 * @param spec 로비입니다.
 * @param accessOf 관마다 방문자에게 문이 어떤지입니다. 닫힌 문 앞의 줄은 지나갈 수 없습니다.
 */
export const createLobbyGround = (
  { bounds, doors, walk }: Pick<LobbySpec, 'bounds' | 'doors' | 'walk'>,
  accessOf: (hallId: GalleryHallId) => LobbyDoorAccess,
): WalkGround => {
  const { foot, halfWidth, rise, run, top } = walk.stairs;
  const { z: ropeZ, ...rope } = walk.rope;
  const ropes = doors
    .filter(({ hallId }) => accessOf(hallId) === 'closed')
    .map(({ label }) => ({ ...rope, x: label[0], z: ropeZ }));
  const count = Math.round((foot - top) / run);

  return {
    ...createRoomGround({
      bounds,
      walk: { front: walk.front, solids: [...walk.solids, ...ropes] },
    }),
    floorAt: (x, z) => {
      if (z <= top) return count * rise;
      if (Math.abs(x) > halfWidth) return 0;

      // 첫 단의 한 칸 앞에서 발을 들기 시작합니다. 단에 닿을 때는 이미 그 높이입니다.
      const climbed = Math.min(count, Math.max(0, (foot - z) / run + 1));
      const step = Math.floor(climbed);
      const lift = Math.max(0, (climbed - step - TREAD) / (1 - TREAD));

      return (step + lift * lift * (3 - 2 * lift)) * rise;
    },
  };
};

/**
 * 서 있는 자리에서 바로 쓸 수 있는 것을 찾습니다. 관리자가 닫은 문도 찾아, 닫혔다고 알릴 수 있게 합니다.
 *
 * @param spec 로비입니다.
 * @param spot 서 있는 자리입니다.
 * @param current 지금 고른 것입니다.
 */
export const findLobbyNearby = (
  { booth, bounds, doors, walk }: Pick<LobbySpec, 'booth' | 'bounds' | 'doors' | 'walk'>,
  { x, z }: Pick<Walker, 'x' | 'z'>,
  current: LobbyNearby,
): LobbyNearby => {
  const slackOf = (subject: LobbyNearby) => (subject === current ? STICKINESS : 0);
  const door = doors.find(({ hallId, label }) => {
    const slack = slackOf(hallId);

    return (
      Math.abs(x - label[0]) <= DOOR_REACH.x + slack && z - bounds.back <= DOOR_REACH.z + slack
    );
  });
  if (door) return door.hallId;
  if (Math.hypot(x - booth.stand.x, z - booth.stand.z) <= BOOTH_REACH + slackOf('booth'))
    return 'booth';

  return z >= walk.exit - slackOf('exit') ? 'exit' : null;
};

/**
 * 로비에 들어와 처음 서는 자리입니다. 관에서 돌아왔으면 그 관의 문 앞이고, 아니면 마을 쪽 입구입니다.
 *
 * @param spec 로비입니다.
 * @param from 방금 나온 관입니다.
 */
export const resolveLobbyEntry = (
  { bounds, doors, walk }: Pick<LobbySpec, 'bounds' | 'doors' | 'walk'>,
  from: GalleryHallId | null,
): LobbySpot => {
  const door = doors.find(({ hallId }) => hallId === from);

  return door
    ? { heading: 0, isFollowed: true, x: door.label[0], z: bounds.back + DOORSTEP }
    : { ...walk.spawn, heading: Math.PI, isFollowed: false };
};
