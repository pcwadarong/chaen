import { generateMetadata } from '@/app/[locale]/project/page';
import { getProjectListPageData } from '@/views/project/model/get-project-list-page-data';
import { ProjectListPage } from '@/views/project/ui/project-list-page';

import { toMeta } from '../seo';

import type { Route } from './+types/projects';

export const loader = async ({ params }: Route.LoaderArgs) => {
  const [pageData, metadata] = await Promise.all([
    getProjectListPageData(params),
    generateMetadata({ params: Promise.resolve(params) }),
  ]);

  return { meta: toMeta(metadata), pageData };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ProjectsRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <ProjectListPage {...loaderData.pageData} key={params.locale} />
);

export default ProjectsRoute;
