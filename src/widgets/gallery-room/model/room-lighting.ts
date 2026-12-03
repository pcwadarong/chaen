import {
  type BakedSceneSpec,
  ROOM_TIMES,
  type RoomDecor,
  type RoomLighting,
  type RoomMap,
  type RoomTime,
} from '@/widgets/gallery-room/model/room-spec';

/** 처음 그릴 때 받는 텍스처의 경로입니다. */
export type RoomTexturePaths = {
  /** 창밖 그림입니다. 없는 방도 있습니다. */
  backdrop?: string;
  lamp: { props: string; room: string };
  light: { frames?: string; props: string; room: string };
  maps: Readonly<Record<string, string>>;
};

/** 장식과 함께 받는 텍스처의 경로입니다. */
export type RoomDecorTexturePaths = {
  lamp: string;
  light: string;
  maps: Readonly<Record<string, string>>;
};

/** 때가 바뀌는 시각입니다. 그 시각부터 그 때입니다. */
const TIME_STARTS: readonly (readonly [hour: number, time: RoomTime])[] = [
  [4, 'dawn'],
  [7, 'morning'],
  [16, 'sunset'],
  [19, 'evening'],
];

/**
 * 주소로 고른 때인지 확인합니다.
 *
 * @param value 주소의 `time` 값입니다.
 * @returns 구운 때 중 하나면 참입니다.
 */
const isRoomTime = (value: string | null | undefined): value is RoomTime =>
  (ROOM_TIMES as readonly string[]).includes(value ?? '');

/**
 * 방문자의 시각에 맞는 때를 고릅니다. 새벽 4~7시, 아침 7~16시, 노을 16~19시, 밤 19~4시입니다.
 *
 * @param hour 방문자 기기의 시(0~23)입니다.
 * @param override 주소의 `?time=`처럼 직접 고른 때입니다. 구운 때가 아니면 무시합니다.
 * @returns 그릴 때입니다.
 */
export const resolveRoomTime = (hour: number, override?: string | null): RoomTime => {
  if (isRoomTime(override)) return override;

  // 4시 전은 전날 밤에 이어집니다.
  return TIME_STARTS.reduce<RoomTime>(
    (time, [from, next]) => (hour >= from ? next : time),
    'evening',
  );
};

/**
 * 그릴 때의 빛을 고릅니다. 때를 나누지 않은 방은 언제나 같은 빛입니다.
 *
 * @param lighting 방의 빛입니다.
 * @param time 그릴 때입니다.
 * @returns 그 때의 빛입니다.
 */
export const resolveRoomLighting = (
  lighting: BakedSceneSpec['lighting'],
  time: RoomTime,
): RoomLighting => ('light' in lighting ? lighting : lighting[time]);

/**
 * 그림 묶음에서 경로만 꺼냅니다.
 *
 * @param maps 이름을 붙인 그림입니다.
 * @returns 같은 이름의 경로입니다.
 */
const toMapPaths = (maps: Readonly<Record<string, RoomMap>>) =>
  Object.fromEntries(Object.entries(maps).map(([key, { path }]) => [key, path]));

/**
 * 처음 그릴 때 받을 텍스처를 고릅니다. 고른 때의 것만 받습니다.
 *
 * @param assets 방의 파일입니다.
 * @param lighting 그릴 때의 빛입니다.
 * @returns 이름을 붙인 경로 묶음입니다.
 */
export const resolveRoomTexturePaths = (
  { lamp, maps }: Pick<BakedSceneSpec['assets'], 'lamp' | 'maps'>,
  { light, window }: RoomLighting,
): RoomTexturePaths => ({
  ...(window ? { backdrop: window } : {}),
  light: {
    room: light.room,
    props: light.props,
    ...(light.frames ? { frames: light.frames } : {}),
  },
  lamp,
  maps: toMapPaths(maps),
});

/**
 * 장식과 함께 받을 텍스처를 고릅니다.
 *
 * @param decor 방의 장식입니다.
 * @param lighting 그릴 때의 빛입니다.
 * @returns 경로 묶음입니다. 장식까지 구운 빛이 없으면 장식을 놓을 수 없어 `null`입니다.
 */
export const resolveDecorTexturePaths = (
  decor: RoomDecor,
  { light }: RoomLighting,
): RoomDecorTexturePaths | null =>
  light.decor ? { light: light.decor, lamp: decor.lamp, maps: toMapPaths(decor.maps) } : null;
