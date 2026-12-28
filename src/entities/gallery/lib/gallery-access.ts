import { GALLERY_SHOWN_HALL_IDS, type GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryArtwork, GalleryState, GalleryTicket } from '@/entities/gallery/model/schema';

/** 현재 요청을 보낸 방문자입니다. `state`가 `null`이면 설정을 읽지 못한 것입니다. */
export type GalleryVisitor = {
  heldTickets: GalleryTicket[];
  isAdmin: boolean;
  state: GalleryState | null;
};

/**
 * 로비의 문이 방문자에게 어떤지 정합니다. 코드로 들어갈 수 있으면 `open`, 코드가 없어 막혔으면 `locked`,
 * 관리자가 닫았거나 설정을 읽지 못해 어떤 코드로도 들어갈 수 없으면 `closed`입니다.
 *
 * @param visitor 방문자입니다.
 * @param hallId 관입니다.
 * @returns 문이 열렸는지, 코드가 없어 막혔는지, 닫혔는지입니다.
 */
export const getLobbyHallAccess = (
  visitor: GalleryVisitor,
  hallId: GalleryHallId,
): 'closed' | 'locked' | 'open' => {
  if (getOpenHallIds(visitor).includes(hallId)) return 'open';

  return visitor.state?.halls[hallId].enabled ? 'locked' : 'closed';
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
  if (isAdmin) return [...GALLERY_SHOWN_HALL_IDS];

  return GALLERY_SHOWN_HALL_IDS.filter(
    hallId =>
      state.halls[hallId].enabled &&
      ((hallId === 'photo' && state.halls.photo.isPublic) ||
        heldTickets.some(ticket => ticket.grants.some(grant => grant.hallId === hallId))),
  );
};

/**
 * 가진 코드 중 하나라도 작품을 허용하는지 정합니다.
 */
const isGranted = ({ heldTickets }: GalleryVisitor, hallId: GalleryHallId, id: string): boolean =>
  heldTickets.some(ticket =>
    ticket.grants.some(
      grant =>
        grant.hallId === hallId && (grant.artworkIds === null || grant.artworkIds.includes(id)),
    ),
  );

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

  return isGranted(visitor, hallId, id);
};

/**
 * 방문자가 공개 저장소의 사진 하나를 전시에서 볼 수 있는지 정합니다.
 * 상시 개방이면 누구나, 아니면 코드가 허용한 사람만 봅니다.
 */
export const canViewPhoto = (visitor: GalleryVisitor, filePath: string): boolean => {
  if (!getOpenHallIds(visitor).includes('photo')) return false;

  return (
    visitor.isAdmin ||
    Boolean(visitor.state?.halls.photo.isPublic) ||
    isGranted(visitor, 'photo', filePath)
  );
};
