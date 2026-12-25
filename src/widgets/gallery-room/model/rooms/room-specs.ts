import type { GalleryHallId } from '@/entities/gallery/model/halls';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

/** PlayCanvas로 그리는 관의 방 정보입니다. */
export const ROOM_SPECS = {
  commission: COMMERCIAL_ROOM_SPEC,
  illustration: ILLUSTRATION_ROOM_SPEC,
  photo: PHOTO_ROOM_SPEC,
} as const;

/**
 * PlayCanvas로 그리는 관인지 확인합니다.
 *
 * @param hallId 관의 이름입니다.
 * @returns 방 정보가 있으면 true입니다.
 */
export const isLitHall = (hallId: GalleryHallId): hallId is keyof typeof ROOM_SPECS =>
  hallId in ROOM_SPECS;
