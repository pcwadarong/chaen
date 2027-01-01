import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

export type WorkAccess = 'all' | 'closed' | 'open';

type Grants = GalleryTicket['grants'];

/**
 * 코드가 작품 하나를 어떻게 여는지 정합니다. `all`은 관 전체를 열어 작품별로 닫을 수 없습니다.
 */
export const getWorkAccess = (
  grants: Grants,
  hallId: GalleryHallId,
  artworkId: string,
): WorkAccess => {
  const grant = grants.find(candidate => candidate.hallId === hallId);
  if (!grant) return 'closed';
  if (grant.artworkIds === null) return 'all';

  return grant.artworkIds.includes(artworkId) ? 'open' : 'closed';
};

/**
 * 코드가 작품 하나를 열거나 닫도록 바꿉니다. 관 전체를 여는 코드는 바꾸지 않습니다.
 * 마지막 작품을 닫으면 관을 빼서, 빈 관이 방문자에게 열려 보이지 않게 합니다.
 * 다만 남는 관이 하나도 없으면 빈 채로 둡니다. 여는 것이 없는 코드는 저장되지 않습니다.
 */
export const setWorkAccess = (
  grants: Grants,
  hallId: GalleryHallId,
  artworkId: string,
  isOpen: boolean,
): Grants => {
  const grant = grants.find(candidate => candidate.hallId === hallId);
  if (grant?.artworkIds === null) return grants;

  const others = grants.filter(candidate => candidate.hallId !== hallId);
  const artworkIds = (grant?.artworkIds ?? []).filter(id => id !== artworkId);
  if (isOpen) artworkIds.push(artworkId);

  return artworkIds.length === 0 && others.length > 0
    ? others
    : [...others, { artworkIds, hallId }];
};
