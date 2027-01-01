import type { TicketExpiry } from '@/entities/gallery/lib/ticket-expiry';
import { GALLERY_HALL_IDS } from '@/entities/gallery/model/halls';
import type { GalleryTicket } from '@/entities/gallery/model/schema';
import { getWorkAccess } from '@/features/manage-gallery/model/ticket-access';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { type GalleryWork, WORK_HALL_LABELS } from '@/features/manage-gallery/model/works';

/**
 * 만료일을 읽기 쉬운 날짜로 바꿉니다. 올해가 아니면 연도를 붙입니다.
 */
export const formatExpiry = (expiresOn: string, now = Date.now()): string => {
  const [year, month, day] = expiresOn.split('-').map(Number);
  const date = `${month}월 ${day}일`;

  return String(year) === getKoreanDate(0, now).slice(0, 4) ? date : `${year}년 ${date}`;
};

/**
 * 시간을 읽기 쉽게 바꿉니다. 정각이면 분을 뺍니다.
 */
export const formatExpiryTime = (expiresTime: string): string => {
  const [hour, minute] = expiresTime.split(':').map(Number);
  const time = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시`;

  return minute === 0 ? time : `${time} ${minute}분`;
};

/**
 * 만료되는 날짜를 만듭니다. 시간을 정했으면 시간도 붙입니다. 무기한이면 `null`입니다.
 */
export const formatDeadline = (
  { expiresOn, expiresTime }: TicketExpiry,
  now = Date.now(),
): string | null =>
  expiresOn &&
  [formatExpiry(expiresOn, now), expiresTime && formatExpiryTime(expiresTime)]
    .filter(Boolean)
    .join(' ');

/**
 * 언제까지 볼 수 있는지 한 줄로 만듭니다. 무기한이면 `null`입니다.
 */
export const describeDeadline = ({ expiresOn, expiresTime }: TicketExpiry): string | null =>
  expiresOn
    ? `${formatExpiry(expiresOn)} ${expiresTime ? formatExpiryTime(expiresTime) : '밤'}까지`
    : null;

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
 * 코드로 받을 수 있는 문서를 한 줄로 요약합니다. 따로 붙인 파일이 있으면 함께 적습니다.
 *
 * @param documents 코드의 문서 설정입니다.
 * @returns 문서를 주지 않으면 빈 문자열입니다.
 */
const describeDocuments = (documents: GalleryTicket['documents']): string => {
  if (!documents) return '';
  const attachedCount = [documents.resume, documents.portfolio].filter(Boolean).length;

  return attachedCount > 0 ? `이력서·포트폴리오(첨부 ${attachedCount}개)` : '이력서·포트폴리오';
};

/**
 * 코드로 열리는 작품과 문서를 한 줄로 요약합니다.
 *
 * @param ticket 요약할 코드입니다.
 * @returns 열리는 것이 없으면 그렇다고 알리는 문구입니다.
 */
export const describeTicket = ({
  documents,
  grants,
}: Pick<GalleryTicket, 'documents' | 'grants'>): string =>
  [describeGrants(grants), describeDocuments(documents)].filter(Boolean).join(', ') ||
  '열리는 것 없음';

/**
 * 코드로 볼 수 있는 작품만 전시 순서대로 고릅니다.
 */
export const listGrantedWorks = (
  grants: GalleryTicket['grants'],
  works: readonly GalleryWork[],
): GalleryWork[] =>
  works.filter(({ hallId, id }) => getWorkAccess(grants, hallId, id) !== 'closed');
