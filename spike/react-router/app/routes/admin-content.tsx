import { getAdminArticles } from '@/entities/article/api/list/get-admin-articles';
import { getAdminProjects } from '@/entities/project/api/list/get-admin-projects';
import { updateArticleVisibilityAction } from '@/features/manage-article/api/update-article-visibility';
import { updateProjectDisplayOrderAction } from '@/features/manage-project/api/update-project-display-order';
import { updateProjectVisibilityAction } from '@/features/manage-project/api/update-project-visibility';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminContentPage } from '@/views/admin-content/ui/admin-content-page';

import type { Route } from './+types/admin-content';

/** 관리자 콘텐츠 관리 화면입니다(src/app/admin/(console)/content/page.tsx와 같습니다). */
export const loader = async () => {
  await requireAdmin();

  const [articles, projects] = await Promise.all([getAdminArticles(), getAdminProjects()]);

  return { articles, now: Date.now(), projects };
};

const AdminContentRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminContentPage
    articles={loaderData.articles}
    now={loaderData.now}
    onSaveProjectOrder={async orderedProjectIds => {
      await updateProjectDisplayOrderAction({ orderedProjectIds });
    }}
    onToggleArticleVisibility={async input => {
      await updateArticleVisibilityAction(input);
    }}
    onToggleProjectVisibility={async input => {
      await updateProjectVisibilityAction(input);
    }}
    projects={loaderData.projects}
  />
);

export default AdminContentRoute;
