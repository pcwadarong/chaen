import { deleteEditorDraftAction } from '@/entities/editor/api/editor-actions';
import { getEditorDraftSummaries } from '@/entities/editor/api/editor-read';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { EditorDraftsPage } from '@/views/editor-drafts/ui/editor-drafts-page';

import type { Route } from './+types/admin-drafts';

/** 관리자 임시저장 목록입니다(src/app/admin/(console)/drafts/page.tsx와 같습니다). */
export const loader = async () => {
  await requireAdmin();

  return { items: await getEditorDraftSummaries() };
};

const AdminDraftsRoute = ({ loaderData }: Route.ComponentProps) => (
  <EditorDraftsPage
    items={loaderData.items}
    onDeleteDraft={async (draftId, contentType) => {
      await deleteEditorDraftAction({ contentType, draftId });
    }}
  />
);

export default AdminDraftsRoute;
