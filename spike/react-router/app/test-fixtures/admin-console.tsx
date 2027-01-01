import type { ComponentProps } from 'react';
import { useSearchParams } from 'react-router';

import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import type { SavedGalleryState } from '@/entities/gallery/model/schema';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { AdminAccessPage } from '@/views/admin-access';
import { AdminContentPage } from '@/views/admin-content/ui/admin-content-page';
import type { ContentTab } from '@/views/admin-content/ui/admin-content-page.types';
import { AdminGalleryPage } from '@/views/admin-gallery';
import { AdminResumePage } from '@/views/admin-resume';
import { AdminConsoleFrame } from '@/widgets/admin-console';

const NOW = Date.parse('2026-12-30T00:00:00.000Z');
const CREATED_AT = '2026-12-01T00:00:00.000Z';

/** 색으로 구분되는 견본 사진입니다. */
const drawSample = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="hsl(${hue} 50% 70%)"/></svg>`)}`;

const PHOTOS: PhotoFileItem[] = Array.from({ length: 10 }, (_, index) => ({
  createdAt: CREATED_AT,
  fileName: `${index}.jpg`,
  filePath: `${index}.jpg`,
  mimeType: 'image/jpeg',
  publicUrl: drawSample(index * 36),
  size: 1,
  updatedAt: CREATED_AT,
}));

const STATE: SavedGalleryState = {
  revision: 1,
  version: 1,
  artworks: [],
  halls: {
    commission: { enabled: true },
    illustration: { enabled: false },
    photo: { enabled: true, isPublic: true },
    portfolio: { enabled: true },
  },
  photos: [],
  placements: {},
  tickets: [
    {
      code: 'ABCDE-12345',
      documents: null,
      enabled: true,
      expiresOn: '2027-01-11',
      expiresTime: null,
      grants: [{ artworkIds: null, hallId: 'commission' }],
      id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      label: 'A 회사',
      passSecret: '',
    },
    {
      code: 'FGHJK-67890',
      documents: null,
      enabled: true,
      expiresOn: '2026-12-01',
      expiresTime: null,
      grants: [{ artworkIds: null, hallId: 'commission' }],
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      label: 'B 회사',
      passSecret: '',
    },
  ],
};

const DRAFTS: EditorDraftSummary[] = [
  { contentId: null, contentType: 'article', id: 'a', title: '쓰다 만 글', updatedAt: CREATED_AT },
  {
    contentId: 'p',
    contentType: 'project',
    id: 'p',
    title: '고치던 프로젝트',
    updatedAt: CREATED_AT,
  },
];

const RESUME_DRAFTS: EditorDraftSummary[] = [
  { contentId: null, contentType: 'resume', id: 'r', title: '이력서 초안', updatedAt: CREATED_AT },
];

const PDF_ITEMS: ComponentProps<typeof AdminResumePage>['pdfUploadItems'] = [
  {
    assetKey: 'resume-ko',
    downloadFileName: 'resume-ko.pdf',
    downloadPath: '/api/pdf/file/resume-ko',
    filePath: 'resume-ko.pdf',
    isPdfReady: true,
    title: '이력서 국문',
  },
];

const TABS: readonly ContentTab[] = ['articles', 'projects', 'drafts'];

/**
 * 로그인과 DB 없이 관리자 화면을 띄워 보는 화면입니다. `?screen=`으로 고릅니다.
 * 저장은 관리자로 로그인했을 때만 됩니다. 그때는 로컬 저장소의 갤러리 설정이 바뀝니다.
 */
const AdminConsoleTestPage = () => {
  const [query, setQuery] = useSearchParams();
  const screen = query.get('screen');

  return (
    <AdminConsoleFrame signOutRedirectPath="/admin/login">
      {screen === 'access' ? (
        <AdminAccessPage initialNow={NOW} initialPhotos={PHOTOS} initialState={STATE} />
      ) : screen === 'content' ? (
        <AdminContentPage
          activeTab={TABS.find(tab => tab === query.get('tab')) ?? 'articles'}
          articles={[]}
          drafts={DRAFTS}
          now={NOW}
          onDeleteDraft={() => Promise.resolve()}
          onTabChange={tab => setQuery({ screen: 'content', tab }, { replace: true })}
          projects={[]}
        />
      ) : screen === 'resume' ? (
        <AdminResumePage drafts={RESUME_DRAFTS} pdfUploadItems={PDF_ITEMS} />
      ) : (
        <AdminGalleryPage initialNow={NOW} initialPhotos={PHOTOS} initialState={STATE} />
      )}
    </AdminConsoleFrame>
  );
};

export default AdminConsoleTestPage;
