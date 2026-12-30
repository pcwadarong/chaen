import { deleteEditorDraftAction } from '@/entities/editor/api/editor-actions';
import { getEditorDraftSummaries } from '@/entities/editor/api/editor-read';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminResumePage } from '@/views/admin-resume';
import { getAdminPdfUploadItems } from '@/widgets/admin-pdf-upload/model/get-admin-pdf-upload-items';

import type { Route } from './+types/admin-resume';

/** 관리자 이력서 화면입니다. 편집 진입과 이력서의 임시저장, PDF 올리기를 둡니다. */
export const loader = async () => {
  await requireAdmin();

  const drafts = await getEditorDraftSummaries();

  return {
    drafts: drafts.filter(({ contentType }) => contentType === 'resume'),
    pdfUploadItems: getAdminPdfUploadItems(),
  };
};

const AdminResumeRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminResumePage
    drafts={loaderData.drafts}
    onDeleteDraft={async (draftId, contentType) => {
      await deleteEditorDraftAction({ contentType, draftId });
    }}
    pdfUploadItems={loaderData.pdfUploadItems}
  />
);

export default AdminResumeRoute;
