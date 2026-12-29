// @vitest-environment node
import { guestMetadata } from '@/views/guest/model/guest-metadata';

describe('guestMetadata', () => {
  it('방명록 메타데이터는 검색 엔진 색인을 막아야 한다', () => {
    expect(guestMetadata.robots).toMatchObject({ follow: false, index: false });
  });
});
