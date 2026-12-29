import { getProjects } from '@/entities/project/api/list/get-projects';
import type { ProjectListPageProps } from '@/views/project/ui/project-list-page';

type GetProjectListPageDataInput = {
  locale: string;
};

/**
 * 프로젝트 목록 화면의 첫 목록을 가져옵니다.
 * 조회에 실패해도 화면은 열리도록 빈 목록을 돌려줍니다.
 */
export const getProjectListPageData = async ({
  locale,
}: GetProjectListPageDataInput): Promise<ProjectListPageProps> => {
  const projectsPage = await getProjects({ locale }).catch(() => ({ items: [], nextCursor: null }));

  return {
    initialCursor: projectsPage.nextCursor,
    initialItems: projectsPage.items,
    locale,
  };
};
