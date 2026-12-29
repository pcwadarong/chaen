import { getProjectListMetadata } from '@/views/project/model/get-project-list-metadata';
import { getProjectListPageData } from '@/views/project/model/get-project-list-page-data';
import { ProjectListPage } from '@/views/project/ui/project-list-page';

import { publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';
import { keepWhileReading } from '../should-revalidate';

import type { Route } from './+types/projects';

export const headers = publicHtmlHeaders;

export const shouldRevalidate = keepWhileReading;

export const loader = async ({ params }: Route.LoaderArgs) => {
  const [pageData, metadata] = await Promise.all([
    getProjectListPageData(params),
    getProjectListMetadata(params),
  ]);

  return { meta: toMeta(metadata), pageData };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ProjectsRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <ProjectListPage {...loaderData.pageData} key={params.locale} />
);

export default ProjectsRoute;
