import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminResumePage } from '@/views/admin-resume';
import { getAdminPdfUploadItems } from '@/widgets/admin-pdf-upload/model/get-admin-pdf-upload-items';

import type { Route } from './+types/admin-resume';

/** 관리자 이력서 화면입니다(src/app/admin/(console)/resume/page.tsx와 같습니다). PDF 올리기와 편집 진입을 둡니다. */
export const loader = async () => {
  await requireAdmin();

  return { pdfUploadItems: getAdminPdfUploadItems() };
};

const AdminResumeRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminResumePage pdfUploadItems={loaderData.pdfUploadItems} />
);

export default AdminResumeRoute;
