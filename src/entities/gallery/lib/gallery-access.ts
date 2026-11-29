import { GALLERY_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryArtwork, GalleryState, GalleryTicket } from '@/entities/gallery/model/schema';

/** 현재 요청을 보낸 방문자입니다. `state`가 `null`이면 설정을 읽지 못한 것입니다. */
export type GalleryVisitor = {
  heldTickets: GalleryTicket[];
  isAdmin: boolean;
  state: GalleryState | null;
};

/**
 * 방문자가 들어갈 수 있는 관 목록을 정합니다.
 * 설정을 읽지 못하면 아무 관도 열지 않고, 꺼진 관은 코드가 있어도 열리지 않습니다.
 */
export const getOpenHallIds = ({
  heldTickets,
  isAdmin,
  state,
}: GalleryVisitor): GalleryHallId[] => {
  if (!state) return [];
  if (isAdmin) return [...GALLERY_HALL_IDS];

  return GALLERY_HALL_IDS.filter(
    hallId =>
      state.halls[hallId].enabled &&
      heldTickets.some(ticket => ticket.grants.some(grant => grant.hallId === hallId)),
  );
};

/**
 * 방문자가 작품 하나를 볼 수 있는지 정합니다.
 * 목록과 이미지 API가 이 함수를 같이 써야 목록에 없는 작품의 이미지만 열리는 일이 없습니다.
 */
export const canViewArtwork = (
  visitor: GalleryVisitor,
  { hallId, id }: Pick<GalleryArtwork, 'hallId' | 'id'>,
): boolean => {
  if (!getOpenHallIds(visitor).includes(hallId)) return false;
  if (visitor.isAdmin) return true;

  return visitor.heldTickets.some(ticket =>
    ticket.grants.some(
      grant =>
        grant.hallId === hallId && (grant.artworkIds === null || grant.artworkIds.includes(id)),
    ),
  );
};
