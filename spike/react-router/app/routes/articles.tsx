import { data } from 'react-router';

import { generateMetadata } from '@/app/[locale]/articles/(search)/page';
import ArticleDetailError from '@/app/[locale]/articles/[id]/error';
import ArticleDetailNotFound from '@/app/[locale]/articles/[id]/not-found';
import {
  getArticlesPageData,
  isSupportedArticlesPageRequest,
  normalizePageParams,
} from '@/views/articles/model/get-articles-page-data';
import { ArticlesPage } from '@/views/articles/ui/articles-page';

import { createDetailErrorBoundary } from '../detail-error-boundary';
import { publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';

import type { Route } from './+types/articles';

export const headers = publicHtmlHeaders;

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const search = Object.fromEntries(new URL(request.url).searchParams);
  const { cursor, cursorHistory, q: query, tag } = search;
  const page = normalizePageParams(search.page);

  if (!page || !isSupportedArticlesPageRequest({ cursor, page })) throw data(null, { status: 404 });

  const [pageData, metadata] = await Promise.all([
    getArticlesPageData({ cursor, cursorHistory, locale: params.locale, page, query, tag }),
    generateMetadata({ params: Promise.resolve(params), searchParams: Promise.resolve(search) }),
  ]);

  return { meta: toMeta(metadata), pageData };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ArticlesRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <ArticlesPage {...loaderData.pageData} key={params.locale} locale={params.locale} />
);

export const ErrorBoundary = createDetailErrorBoundary(ArticleDetailNotFound, ArticleDetailError);

export default ArticlesRoute;
