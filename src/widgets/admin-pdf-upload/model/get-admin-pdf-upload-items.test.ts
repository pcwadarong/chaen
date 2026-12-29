/** @vitest-environment node */

import { getAdminPdfUploadItems } from '@/widgets/admin-pdf-upload/model/get-admin-pdf-upload-items';

describe('getAdminPdfUploadItems', () => {
  it('관리자 목록을 만들면 이력서 두 종류만 담고 포트폴리오는 올릴 수 없어야 한다', () => {
    expect(getAdminPdfUploadItems()).toEqual([
      expect.objectContaining({
        assetKey: 'resume-ko',
        downloadPath: '/api/pdf/file/resume-ko',
        isPdfReady: false,
        title: '이력서 PDF · 국문',
      }),
      expect.objectContaining({
        assetKey: 'resume-en',
        downloadPath: '/api/pdf/file/resume-en',
        isPdfReady: false,
        title: '이력서 PDF · 영문',
      }),
    ]);
  });
});
