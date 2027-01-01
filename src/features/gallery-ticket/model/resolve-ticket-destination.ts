import { buildGalleryHallPath, isShownHall } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

/**
 * 코드를 쓴 뒤 보낼 경로를 정합니다. 지금 여는 관이 하나뿐인 코드는 그 관으로, 나머지는 로비로 보냅니다.
 * 갤러리에서 뺀 관만 허용하는 코드도 있어, 그 관의 주소로 보내면 없는 페이지가 됩니다.
 * 문서만 받는 코드는 볼 작품이 없으므로 받는 버튼이 있는 이력서로 보냅니다.
 */
export const resolveTicketDestination = ({
  documents,
  grants,
}: Pick<GalleryTicket, 'documents' | 'grants'>): string => {
  const shown = grants.filter(({ hallId }) => isShownHall(hallId));
  if (documents && shown.length === 0) return '/resume';

  return shown.length === 1 ? buildGalleryHallPath(shown[0].hallId) : '/gallery';
};
