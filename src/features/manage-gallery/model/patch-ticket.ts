import type { GalleryTicket, GalleryTicketSettings } from '@/entities/gallery/model/schema';
import { updateTicket } from '@/features/manage-gallery/api/manage-gallery-actions';
import type { RunGalleryAction } from '@/features/manage-gallery/model/use-admin-gallery';

/**
 * 코드 설정만 바꿉니다. 저장 직전의 최신 설정에서 시작합니다.
 *
 * @param run 순서대로 저장하는 함수입니다.
 * @param key 저장하는 동안 표시할 이름입니다.
 * @param id 바꿀 코드입니다.
 * @param getPatch 최신 코드에서 바꿀 값을 고릅니다.
 * @param successMessage 저장한 뒤 보여줄 문구입니다. 없으면 조용히 저장합니다.
 * @returns 저장했으면 true입니다.
 */
export const patchTicket = (
  run: RunGalleryAction,
  key: string,
  id: string,
  getPatch: (ticket: GalleryTicket) => Partial<GalleryTicketSettings>,
  successMessage?: string,
) =>
  run(
    key,
    latest => {
      const ticket = latest.tickets.find(candidate => candidate.id === id);
      if (!ticket) return Promise.reject(new Error('[gallery] 코드를 찾지 못했습니다.'));

      const { enabled, expiresOn, expiresTime, grants, label } = ticket;

      return updateTicket({
        id,
        settings: { enabled, expiresOn, expiresTime, grants, label, ...getPatch(ticket) },
      });
    },
    successMessage,
  );
