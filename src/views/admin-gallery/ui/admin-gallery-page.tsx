import React from 'react';

import type { GalleryState } from '@/entities/gallery/model/schema';
import { AdminConsoleShell } from '@/widgets/admin-console';
import { AdminGalleryPanel } from '@/widgets/admin-gallery';

type AdminGalleryPageProps = { initialState: GalleryState; signOutRedirectPath: string };

/**
 * 갤러리 코드와 작품을 관리하는 관리자 페이지입니다.
 */
export const AdminGalleryPage = ({ initialState, signOutRedirectPath }: AdminGalleryPageProps) => (
  <AdminConsoleShell
    activeSection="gallery"
    signOutRedirectPath={signOutRedirectPath}
    title="Gallery"
  >
    <AdminGalleryPanel initialState={initialState} />
  </AdminConsoleShell>
);
