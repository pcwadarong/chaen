import { data } from 'react-router';

import ArticleDetailError from '@/app/[locale]/articles/[id]/error';
import ArticleDetailNotFound from '@/app/[locale]/articles/[id]/not-found';
import { generateMetadata } from '@/app/[locale]/articles/tag/[tag]/page';
import { getTagLabelMapBySlugs } from '@/entities/tag';
import { getArticleTagPageData } from '@/views/articles/model/get-article-tag-page-data';
import {
  normalizePageParams,
  normalizeTagParams,
} from '@/views/articles/model/get-articles-page-data';
import { ArticleTagPage } from '@/views/articles/ui/article-tag-page';

import { createDetailErrorBoundary } from '../detail-error-boundary';
import { publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';

import type { Route } from './+types/article-tag';

export const headers = publicHtmlHeaders;

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const { locale } = params;
  const search = Object.fromEntries(new URL(request.url).searchParams);
  const page = normalizePageParams(search.page);
  const tag = normalizeTagParams(params.tag);
  if (!page || !tag) throw data(null, { status: 404 });

  // 없는 태그와 잘못된 페이지 번호는 generateMetadata가 404로 막습니다.
  const [metadata, pageData, labels] = await Promise.all([
    generateMetadata({ params: Promise.resolve(params), searchParams: Promise.resolve(search) }),
    getArticleTagPageData({
      cursor: search.cursor,
      cursorHistory: search.cursorHistory,
      locale,
      page,
      query: search.q,
      tag,
    }),
    getTagLabelMapBySlugs({ locale, slugs: [tag] }),
  ]);

  return { label: labels.data.get(tag) ?? tag, meta: toMeta(metadata), pageData };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ArticleTagRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <ArticleTagPage
    {...loaderData.pageData}
    activeTagLabel={loaderData.label}
    key={`${params.locale}/${params.tag}`}
    locale={params.locale}
  />
);

export const ErrorBoundary = createDetailErrorBoundary(ArticleDetailNotFound, ArticleDetailError);

export default ArticleTagRoute;
