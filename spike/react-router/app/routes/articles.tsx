import { data } from 'react-router';

import { type AppLocale, locales } from '@/i18n/routing';
import { buildLocaleAlternates } from '@/shared/lib/seo/metadata';
import {
  buildArticlesPageHref,
  getArticlesPageData,
  isSupportedArticlesPageRequest,
  normalizePageParams,
} from '@/views/articles/model/get-articles-page-data';
import { ArticlesPage } from '@/views/articles/ui/articles-page';

import { messagesByLocale } from '../messages';
import { alternateLinks } from '../seo';

import type { Route } from './+types/articles';

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const locale = params.locale as AppLocale;
  const search = new URL(request.url).searchParams;
  const read = (key: string) => search.get(key) ?? undefined;
  const cursor = read('cursor');
  const page = normalizePageParams(read('page'));

  if (!page || !isSupportedArticlesPageRequest({ cursor, page })) throw data(null, { status: 404 });

  const pageData = await getArticlesPageData({
    cursor,
    cursorHistory: read('cursorHistory'),
    locale,
    page,
    query: read('q'),
    tag: read('tag'),
  });
  const copy = messagesByLocale[locale].Articles;

  return {
    alternates: buildLocaleAlternates({
      canonicalLocale: locale,
      pathnameByLocale: Object.fromEntries(
        locales.map(candidate => [candidate, buildArticlesPageHref({ locale: candidate })]),
      ),
    }),
    description: copy.description,
    pageData,
    title: copy.title,
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) =>
  loaderData
    ? [
        { title: `${loaderData.title} | chaen` },
        { content: loaderData.description, name: 'description' },
        ...alternateLinks(loaderData.alternates),
      ]
    : [];

const ArticlesRoute = ({ loaderData, params }: Route.ComponentProps) => (
  <ArticlesPage {...loaderData.pageData} locale={params.locale} />
);

export default ArticlesRoute;
