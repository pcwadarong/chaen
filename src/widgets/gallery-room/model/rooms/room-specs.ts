import type { ShownHallId } from '@/entities/gallery/model/halls';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';

/** 관마다 다른 방 정보입니다. */
export const ROOM_SPECS = {
  commission: COMMERCIAL_ROOM_SPEC,
  illustration: ILLUSTRATION_ROOM_SPEC,
  photo: PHOTO_ROOM_SPEC,
} as const satisfies Record<ShownHallId, unknown>;
