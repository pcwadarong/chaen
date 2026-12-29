import React from 'react';

import { actionButtonClass } from '@/shared/ui/action-button/action-button';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { EditIcon } from '@/shared/ui/icons/app-icons';
import { LinkPendingIcon } from '@/shared/ui/link-pending/link-pending';
import { AdminConsolePage } from '@/widgets/admin-console';
import type { AdminPdfUploadItem } from '@/widgets/admin-pdf-upload';
import { AdminPdfUploadPanel } from '@/widgets/admin-pdf-upload';

type AdminResumePageProps = {
  pdfUploadItems: AdminPdfUploadItem[];
};

/**
 * 관리자 resume 작업 허브를 렌더링합니다.
 * resume 본문 편집 진입과 PDF 파일 관리를 한 화면에 모읍니다.
 */
export const AdminResumePage = ({ pdfUploadItems }: AdminResumePageProps) => (
  <AdminConsolePage
    action={
      <AppLink className={actionButtonClass({ tone: 'primary' })} href="/admin/resume/edit">
        <LinkPendingIcon href="/admin/resume/edit">
          <EditIcon aria-hidden color="current" />
        </LinkPendingIcon>
        이력서 편집
      </AppLink>
    }
    title="Resume"
  >
    <AdminPdfUploadPanel initialItems={pdfUploadItems} />
  </AdminConsolePage>
);
