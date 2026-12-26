import { ROOM_TIMES, type RoomTime } from '@/widgets/gallery-room/model/room-spec';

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
 * @returns 정해 둔 때 중 하나면 참입니다.
 */
const isRoomTime = (value: string | null | undefined): value is RoomTime =>
  (ROOM_TIMES as readonly string[]).includes(value ?? '');

/**
 * 방문자의 시각에 맞는 때를 고릅니다. 새벽 4~7시, 아침 7~16시, 노을 16~19시, 밤 19~4시입니다.
 *
 * @param hour 방문자 기기의 시(0~23)입니다.
 * @param override 주소의 `?time=`처럼 직접 고른 때입니다. 정해 둔 때가 아니면 무시합니다.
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
