import { buildGalleryHallPath } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

/**
 * 코드를 쓴 뒤 보낼 경로를 정합니다. 관이 하나뿐인 코드는 그 관으로, 나머지는 로비로 보냅니다.
 */
export const resolveTicketDestination = ({ grants }: Pick<GalleryTicket, 'grants'>): string => {
  const [firstGrant, ...otherGrants] = grants;

  return firstGrant && otherGrants.length === 0
    ? buildGalleryHallPath(firstGrant.hallId)
    : '/gallery';
};
