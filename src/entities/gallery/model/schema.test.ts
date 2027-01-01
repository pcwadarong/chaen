/* @vitest-environment node */

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { galleryStateSchema, galleryTicketPatchSchema } from '@/entities/gallery/model/schema';

describe('갤러리 코드의 문서 설정', () => {
  it('문서 설정이 생기기 전에 저장한 코드면, 문서를 주지 않는 코드로 읽어야 한다', () => {
    const ticket = {
      code: 'ABCDE-FGHJK',
      enabled: true,
      expiresOn: null,
      grants: [{ artworkIds: null, hallId: 'photo' }],
      id: '11111111-1111-4111-8111-111111111111',
      label: '예전 코드',
      passSecret: 's'.repeat(32),
    };
    const state = galleryStateSchema.parse({ ...createEmptyGalleryState(), tickets: [ticket] });

    expect(state.tickets[0].documents).toBeNull();
  });

  it('고친 항목에 문서가 없으면, 문서를 끄는 값으로 채우지 않아야 한다', () => {
    expect(galleryTicketPatchSchema.parse({ enabled: false })).toEqual({ enabled: false });
  });
});
