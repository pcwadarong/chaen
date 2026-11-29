import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import type { GalleryArtwork, GalleryTicket } from '@/entities/gallery/model/schema';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { WORK_HALL_LABELS } from '@/features/manage-gallery/model/works';

/**
 * 만료일을 읽기 쉬운 날짜로 바꿉니다. 올해가 아니면 연도를 붙입니다.
 */
export const formatExpiry = (expiresOn: string, now = Date.now()): string => {
  const [year, month, day] = expiresOn.split('-').map(Number);
  const date = `${month}월 ${day}일`;

  return String(year) === getKoreanDate(0, now).slice(0, 4) ? date : `${year}년 ${date}`;
};

/**
 * 코드로 볼 수 있는 범위를 한 줄로 요약합니다. 관 전체는 한데 묶습니다.
 */
export const describeGrants = (grants: GalleryTicket['grants']): string => {
  const ordered = GALLERY_HALL_IDS.flatMap(
    hallId => grants.find(grant => grant.hallId === hallId) ?? [],
  );
  const wholeHalls = ordered
    .filter(({ artworkIds }) => artworkIds === null)
    .map(({ hallId }) => WORK_HALL_LABELS[hallId]);

  return [
    ...(wholeHalls.length > 0 ? [`${wholeHalls.join(', ')} 전체`] : []),
    ...ordered.flatMap(({ artworkIds, hallId }) =>
      artworkIds && artworkIds.length > 0
        ? [`${WORK_HALL_LABELS[hallId]} ${artworkIds.length}점`]
        : [],
    ),
  ].join(', ');
};

/**
 * 코드로 볼 수 있는 작품만 전시 순서대로 고릅니다.
 */
export const listGrantedArtworks = (
  grants: GalleryTicket['grants'],
  artworks: readonly GalleryArtwork[],
): GalleryArtwork[] =>
  GALLERY_HALL_IDS.flatMap(hallId => {
    const grant = grants.find(candidate => candidate.hallId === hallId);
    if (!grant) return [];

    return artworks.filter(
      artwork =>
        artwork.hallId === hallId &&
        (grant.artworkIds === null || grant.artworkIds.includes(artwork.id)),
    );
  });
