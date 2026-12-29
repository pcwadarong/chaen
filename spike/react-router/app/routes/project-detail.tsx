import { data } from 'react-router';

import { messagesByLocale } from '@/i18n/messages';
import type { AppLocale } from '@/i18n/routing';
import { BodyHtmlContext } from '@/shared/ui/markdown/body-html';
import { getProjectDetailMetadata } from '@/views/project/model/get-project-detail-metadata';
import {
  getProjectDetailArchivePageData,
  getProjectDetailShellData,
} from '@/views/project/model/get-project-detail-page-data';
import { ProjectDetailError } from '@/views/project/ui/project-detail-error';
import { ProjectDetailNotFound } from '@/views/project/ui/project-detail-not-found';
import { ProjectDetailPage } from '@/views/project/ui/project-detail-page';

import { createDetailErrorBoundary } from '../detail-error-boundary';
import { pageStateContext, publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';
import { getBodyHtml } from '../stored-body.server';
import { withDeadline } from '../with-deadline';

import type { Route } from './+types/project-detail';

export const headers = publicHtmlHeaders;

export const loader = async ({ context, params }: Route.LoaderArgs) => {
  const locale = params.locale as AppLocale;
  const [{ item, resolvedLocale }, metadata] = await Promise.all([
    getProjectDetailShellData({ locale, projectSlug: params.id }),
    getProjectDetailMetadata(params),
  ]);
  if (!item) throw data(null, { status: 404 });

  const itemWithoutBody = { ...item, content: null };

  return {
    // 본문보다 늦어도 되는 목록은 기다리지 않고 흘려보냅니다.
    archivePage: withDeadline(
      getProjectDetailArchivePageData({ item, locale: resolvedLocale ?? locale }),
      { items: [itemWithoutBody], nextCursor: null },
      () => {
        context.get(pageStateContext).isComplete = false;
      },
    ),
    bodyHtml: await getBodyHtml({
      emptyText: messagesByLocale[locale].ProjectDetail.emptyContent,
      locale,
      markdown: item.content,
    }),
    item: itemWithoutBody,
    meta: toMeta(metadata),
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ProjectDetailRoute = ({
  loaderData: { archivePage, bodyHtml, item },
  params,
}: Route.ComponentProps) => {
  // 다른 프로젝트로 넘어가면 화면을 새로 만듭니다. 그대로 두면 본문 스크롤 위치가 남습니다.
  const id = `${params.locale}/${item.id}`;

  return (
    <BodyHtmlContext value={{ html: bodyHtml, id }}>
      <ProjectDetailPage
        initialArchivePagePromise={archivePage}
        item={item}
        key={id}
        locale={params.locale as AppLocale}
      />
    </BodyHtmlContext>
  );
};

export const ErrorBoundary = createDetailErrorBoundary(ProjectDetailNotFound, ProjectDetailError);

export default ProjectDetailRoute;
