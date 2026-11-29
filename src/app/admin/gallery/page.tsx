import type { Metadata } from 'next';
import React from 'react';

import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { buildAdminPath } from '@/features/admin-session';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminGalleryPage } from '@/views/admin-gallery';

export const metadata: Metadata = { robots: { follow: false, index: false } };

/** 저장소가 서울에 있어, 기본값인 미국에서 실행하면 호출마다 태평양을 왕복합니다. */
export const preferredRegion = 'icn1';

/**
 * 관리자 갤러리 페이지 엔트리입니다. 입장권 서명 키는 브라우저로 내려보내지 않습니다.
 */
const AdminGalleryRoute = async () => {
  await requireAdmin();

  const { tickets, ...state } = await readGalleryStateForAdmin();

  return (
    <AdminGalleryPage
      initialState={{ ...state, tickets: tickets.map(ticket => ({ ...ticket, passSecret: '' })) }}
      signOutRedirectPath={buildAdminPath({ section: 'login' })}
    />
  );
};

export default AdminGalleryRoute;
