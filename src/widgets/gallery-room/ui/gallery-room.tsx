import React from 'react';

import type { ShownHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';
import { LitGalleryRoom } from '@/widgets/gallery-room/ui/lit-room/lit-gallery-room';

type GalleryRoomProps = { hallId: ShownHallId; items: GalleryRoomItem[]; name: string };

/** 관에 맞는 전시실을 그립니다. */
export const GalleryRoom = ({ hallId, ...props }: GalleryRoomProps) => (
  <LitGalleryRoom spec={ROOM_SPECS[hallId]} {...props} />
);
