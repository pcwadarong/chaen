import Link from 'next/link';
import React from 'react';

import { actionButtonClass } from '@/shared/ui/action-button/action-button';
import { EditIcon } from '@/shared/ui/icons/app-icons';
import { AdminConsoleShell } from '@/widgets/admin-console';
import type { AdminPdfUploadItem } from '@/widgets/admin-pdf-upload';
import { AdminPdfUploadPanel } from '@/widgets/admin-pdf-upload';

type AdminResumePageProps = {
  pdfUploadItems: AdminPdfUploadItem[];
  signOutRedirectPath: string;
};

/**
 * 관리자 resume 작업 허브를 렌더링합니다.
 * resume 본문 편집 진입과 PDF 파일 관리를 한 화면에 모읍니다.
 */
export const AdminResumePage = ({ pdfUploadItems, signOutRedirectPath }: AdminResumePageProps) => (
  <AdminConsoleShell
    action={
      <Link className={actionButtonClass({ tone: 'primary' })} href="/admin/resume/edit">
        <EditIcon aria-hidden color="current" />
        이력서 편집
      </Link>
    }
    activeSection="resume"
    signOutRedirectPath={signOutRedirectPath}
    title="Resume"
  >
    <AdminPdfUploadPanel initialItems={pdfUploadItems} />
  </AdminConsoleShell>
);
