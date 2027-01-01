import type { GalleryTicket, GalleryTicketSettings } from '@/entities/gallery/model/schema';
import { updateTicket } from '@/features/manage-gallery/api/manage-gallery-actions';
import type { RunGalleryAction } from '@/features/manage-gallery/model/use-admin-gallery';

/**
 * 편집 창을 연 뒤 바꾼 항목만 고릅니다. 만료일과 시간은 함께여야 뜻이 있어, 하나만 바꿔도 같이 담습니다.
 *
 * @param initial 창을 열었을 때의 설정입니다.
 * @param next 입력한 설정입니다. 사용 여부는 이 창에서 바꾸지 않습니다.
 * @returns 저장할 항목입니다.
 */
export const pickTicketChanges = (
  initial: GalleryTicketSettings,
  next: Omit<GalleryTicketSettings, 'enabled'>,
): Partial<GalleryTicketSettings> => ({
  ...(next.label !== initial.label && { label: next.label }),
  ...((next.expiresOn !== initial.expiresOn || next.expiresTime !== initial.expiresTime) && {
    expiresOn: next.expiresOn,
    expiresTime: next.expiresTime,
  }),
  ...(JSON.stringify(next.grants) !== JSON.stringify(initial.grants) && { grants: next.grants }),
  ...(JSON.stringify(next.documents) !== JSON.stringify(initial.documents) && {
    documents: next.documents,
  }),
});

/**
 * 코드에서 바꾼 값만 저장합니다.
 * 설정을 통째로 보내면, 그사이 꺼둔 코드가 화면에 남아 있던 옛 값으로 다시 켜질 수 있습니다.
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

      return updateTicket({ id, patch: getPatch(ticket), revision: latest.revision });
    },
    successMessage,
  );
