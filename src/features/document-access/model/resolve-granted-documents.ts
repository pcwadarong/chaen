import type { GalleryVisitor } from '@/entities/gallery/lib/gallery-access';
import type { TicketDocuments } from '@/entities/gallery/model/schema';

/**
 * 방문자가 받을 수 있는 이력서와 포트폴리오를 정합니다.
 *
 * 문서를 여는 코드가 여러 개면 가장 나중에 연 코드를 따릅니다. 관리자도 코드를 열었으면 그 코드를
 * 따라서, 받는 사람에게 어떤 파일이 보이는지 초대 링크로 미리 볼 수 있습니다.
 *
 * @param visitor 현재 방문자입니다. 설정을 읽지 못했으면 아무 문서도 주지 않습니다.
 * @returns 받을 수 없으면 `null`이고, 값이 `null`인 종류는 기본 파일을 받습니다.
 */
export const resolveGrantedDocuments = ({
  heldTickets,
  isAdmin,
  state,
}: GalleryVisitor): TicketDocuments | null => {
  if (!state) return null;
  const granted = heldTickets.find(({ documents }) => documents)?.documents;

  return granted ?? (isAdmin ? { portfolio: null, resume: null } : null);
};
