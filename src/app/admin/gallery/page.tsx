import type { Metadata } from 'next';
import React from 'react';

import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import { buildAdminPath } from '@/features/admin-session';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminGalleryPage } from '@/views/admin-gallery';

export const metadata: Metadata = { robots: { follow: false, index: false } };

/**
 * 관리자 갤러리 페이지 엔트리입니다. 입장권 서명 키는 브라우저로 내려보내지 않습니다.
 */
const AdminGalleryRoute = async () => {
  await requireAdmin();

  const [{ tickets, ...state }, photos] = await Promise.all([
    readGalleryStateForAdmin(),
    // 사진 목록을 읽지 못해도 코드와 그림은 관리할 수 있어야 합니다.
    listPhotoFiles().catch(() => null),
  ]);

  return (
    <AdminGalleryPage
      initialNow={Date.now()}
      initialPhotos={photos}
      initialState={{ ...state, tickets: tickets.map(ticket => ({ ...ticket, passSecret: '' })) }}
      signOutRedirectPath={buildAdminPath({ section: 'login' })}
    />
  );
};

export default AdminGalleryRoute;
