import type { ComponentProps } from 'react';

import {
  publishResumeContentAction,
  saveResumeDraftAction,
} from '@/entities/resume/api/resume-editor-actions';
import { getResumeEditorSeed } from '@/entities/resume/api/resume-editor-read';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { ResumeEditorPage } from '@/views/resume-editor';

import type { Route } from './+types/admin-resume-edit';

type ResumeEditorProps = ComponentProps<typeof ResumeEditorPage>;
type DraftSaveState = Parameters<NonNullable<ResumeEditorProps['onDraftSave']>>[0];
type PublishState = Parameters<NonNullable<ResumeEditorProps['onPublishSubmit']>>[0];

/** 이력서 편집 화면입니다(src/app/admin/resume/edit/page.tsx와 같습니다). */
export const loader = async ({ request }: Route.LoaderArgs) => {
  await requireAdmin();

  const draftId = new URL(request.url).searchParams.get('draftId') ?? undefined;

  return getResumeEditorSeed({ draftId });
};

const AdminResumeEditRoute = ({ loaderData }: Route.ComponentProps) => (
  <ResumeEditorPage
    backHref={buildAdminSubPath('/resume')}
    hideAppFrameFooter
    initialContents={loaderData.initialContents}
    initialDraftId={loaderData.initialDraftId}
    initialSavedAt={loaderData.initialSavedAt}
    onDraftSave={(state: DraftSaveState, draftId?: string | null) =>
      saveResumeDraftAction({ draftId, state })
    }
    onPublishSubmit={(state: PublishState, draftId?: string | null) =>
      publishResumeContentAction({ draftId, state })
    }
  />
);

export default AdminResumeEditRoute;
