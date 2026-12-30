import { useSearchParams } from 'react-router';

import { getAdminArticles } from '@/entities/article/api/list/get-admin-articles';
import { deleteEditorDraftAction } from '@/entities/editor/api/editor-actions';
import { getEditorDraftSummaries } from '@/entities/editor/api/editor-read';
import { getAdminProjects } from '@/entities/project/api/list/get-admin-projects';
import { updateArticleVisibilityAction } from '@/features/manage-article/api/update-article-visibility';
import { updateProjectDisplayOrderAction } from '@/features/manage-project/api/update-project-display-order';
import { updateProjectVisibilityAction } from '@/features/manage-project/api/update-project-visibility';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminContentPage } from '@/views/admin-content/ui/admin-content-page';

import { keepOnSearchChange } from '../should-revalidate';

import type { Route } from './+types/admin-content';

/** 관리자 콘텐츠 관리 화면입니다. */
export const loader = async () => {
  await requireAdmin();

  const [articles, projects, drafts] = await Promise.all([
    getAdminArticles(),
    getAdminProjects(),
    getEditorDraftSummaries(),
  ]);

  return {
    articles,
    // 이력서의 임시저장은 이력서 화면에서 봅니다.
    drafts: drafts.filter(({ contentType }) => contentType !== 'resume'),
    now: Date.now(),
    projects,
  };
};

export const shouldRevalidate = keepOnSearchChange;

const AdminContentRoute = ({ loaderData }: Route.ComponentProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab');

  return (
    <AdminContentPage
      activeTab={tab === 'drafts' || tab === 'projects' ? tab : 'articles'}
      articles={loaderData.articles}
      drafts={loaderData.drafts}
      now={loaderData.now}
      onDeleteDraft={async (draftId, contentType) => {
        await deleteEditorDraftAction({ contentType, draftId });
      }}
      onSaveProjectOrder={async orderedProjectIds => {
        await updateProjectDisplayOrderAction({ orderedProjectIds });
      }}
      onTabChange={nextTab =>
        setSearchParams(nextTab === 'articles' ? {} : { tab: nextTab }, {
          preventScrollReset: true,
          replace: true,
        })
      }
      onToggleArticleVisibility={async input => {
        await updateArticleVisibilityAction(input);
      }}
      onToggleProjectVisibility={async input => {
        await updateProjectVisibilityAction(input);
      }}
      projects={loaderData.projects}
    />
  );
};

export default AdminContentRoute;
