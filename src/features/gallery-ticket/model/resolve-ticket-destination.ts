import { buildGalleryHallPath, GALLERY_SHOWN_HALL_IDS } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

/**
 * 코드를 쓴 뒤 보낼 경로를 정합니다. 지금 여는 관이 하나뿐인 코드는 그 관으로, 나머지는 로비로 보냅니다.
 * 갤러리에서 뺀 관만 허용하는 코드도 있어, 그 관의 주소로 보내면 없는 페이지가 됩니다.
 */
export const resolveTicketDestination = ({ grants }: Pick<GalleryTicket, 'grants'>): string => {
  const shown = grants.filter(({ hallId }) =>
    (GALLERY_SHOWN_HALL_IDS as readonly string[]).includes(hallId),
  );

  return shown.length === 1 ? buildGalleryHallPath(shown[0].hallId) : '/gallery';
};
