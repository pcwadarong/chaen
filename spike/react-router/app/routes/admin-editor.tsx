import type { ComponentProps } from 'react';

import {
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import {
  createEditorSeed,
  getEditorDraftSeed,
  getEditorSeed,
} from '@/entities/editor/api/editor-read';
import { getTagOptionsByLocale } from '@/entities/tag/api/query-tags';
import { getAllTechStacks } from '@/entities/tech-stack/api/query-tech-stacks';
import { mapTechStacksToAvailableTags } from '@/entities/tech-stack/model/map-tech-stacks-to-available-tags';
import { buildAdminSubPath } from '@/features/admin-session/model/admin-path';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { EditorPage } from '@/views/editor/ui/editor-page';

import type { Route } from './+types/admin-editor';

type EditorProps = ComponentProps<typeof EditorPage>;
type DraftSaveArgs = Parameters<NonNullable<EditorProps['onDraftSave']>>;
type PublishArgs = Parameters<NonNullable<EditorProps['onPublishSubmit']>>;

/**
 * 글·프로젝트의 새로 쓰기와 고치기 화면입니다. 네 주소(routes.ts)가 이 파일 하나를 씁니다.
 * src/app/admin/{articles,projects}/{new,[id]/edit}/page.tsx와 같은 일을 합니다.
 */
export const loader = async ({ params, request }: Route.LoaderArgs) => {
  await requireAdmin();

  const url = new URL(request.url);
  const contentType: 'article' | 'project' = url.pathname.startsWith('/admin/projects/')
    ? 'project'
    : 'article';
  const contentId = params.id;
  const draftId = url.searchParams.get('draftId');
  const [availableTags, seed] = await Promise.all([
    contentType === 'article'
      ? getTagOptionsByLocale('ko')
      : getAllTechStacks()
          .catch(() => [])
          .then(mapTechStacksToAvailableTags),
    contentId
      ? getEditorSeed({ contentId, contentType })
      : draftId
        ? getEditorDraftSeed({ contentType, draftId })
        : createEditorSeed(contentType),
  ]);

  if (!seed) throw new Response(null, { status: 404 });

  return { availableTags, contentId, contentType, seed };
};

const AdminEditorRoute = ({ loaderData }: Route.ComponentProps) => {
  const { availableTags, contentId, contentType, seed } = loaderData;

  // Next 화면처럼 편집기가 넘기는 네 번째 값(마지막 저장 시각)까지 받아 충돌 확인에 씁니다.
  const handleDraftSave = (
    state: DraftSaveArgs[0],
    settings: DraftSaveArgs[1],
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) =>
    saveEditorDraftAction({
      contentId,
      contentType,
      draftId,
      expectedUpdatedAt,
      settings,
      state,
    });

  const handlePublishSubmit = (
    settings: PublishArgs[0],
    editorState: PublishArgs[1],
    draftId?: string | null,
    expectedUpdatedAt?: string | null,
  ) =>
    publishEditorContentAction({
      contentId,
      contentType,
      draftId,
      editorState,
      expectedUpdatedAt,
      settings,
    });

  return (
    <EditorPage
      availableTags={availableTags}
      backHref={buildAdminSubPath('/content')}
      hideAppFrameFooter
      onDraftSave={handleDraftSave}
      onPublishSubmit={handlePublishSubmit}
      {...seed}
    />
  );
};

export default AdminEditorRoute;
