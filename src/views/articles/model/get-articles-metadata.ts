import type { ArticlesListQueryKey } from '@/entities/article/model/list-route';
import { getTranslations } from '@/i18n/get-translations';
import { type AppLocale, locales } from '@/i18n/routing';
import { notFound } from '@/shared/lib/navigation/route-response';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocaleAlternates } from '@/shared/lib/seo/metadata';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import {
  buildArticlesPageHref,
  getArticlesPageData,
  isSupportedArticlesPageRequest,
  normalizeCursorHistoryParams,
  normalizeCursorParams,
  normalizePageParams,
  normalizeSearchParams,
  normalizeTagParams,
} from '@/views/articles/model/get-articles-page-data';

type GetArticlesMetadataInput = {
  locale: string;
  search: Partial<Record<ArticlesListQueryKey, string | string[]>>;
};

/**
 * 아티클 목록 메타데이터를 생성합니다. 없는 페이지 번호면 404를 던집니다.
 *
 * @param input.locale 화면 언어입니다.
 * @param input.search 주소의 검색 조건입니다.
 * @returns 목록 화면의 메타데이터입니다.
 */
export const getArticlesMetadata = async ({
  locale,
  search,
}: GetArticlesMetadataInput): Promise<PageMetadata> => {
  const { cursor, cursorHistory, page, q, tag } = search;
  const normalizedPage = normalizePageParams(page);
  const normalizedCursor = normalizeCursorParams(cursor);
  const normalizedCursorHistory = normalizeCursorHistoryParams(cursorHistory);
  const normalizedQuery = normalizeSearchParams(q);
  const normalizedTag = normalizedQuery ? '' : normalizeTagParams(tag);

  if (!normalizedPage) notFound();
  if (!isSupportedArticlesPageRequest({ cursor, page: normalizedPage })) notFound();

  const [pageData, t] = await Promise.all([
    getArticlesPageData({
      cursor,
      cursorHistory,
      locale,
      page: normalizedPage,
      query: q,
      tag,
    }),
    getTranslations({ locale, namespace: 'Articles' }),
  ]);

  if (pageData.pagination.currentPage !== normalizedPage) {
    notFound();
  }

  const title =
    normalizedPage > 1
      ? t('paginationTitle', {
          page: normalizedPage,
          title: t('title'),
        })
      : t('title');
  const canonicalPathname = buildArticlesPageHref({
    cursor: normalizedCursor,
    cursorHistory: normalizedCursorHistory,
    locale,
    page: normalizedPage,
    query: normalizedQuery,
    tag: normalizedTag,
  });
  const alternates =
    normalizedPage > 1
      ? {
          canonical: buildAbsoluteSiteUrl(canonicalPathname),
        }
      : buildLocaleAlternates({
          canonicalLocale: locale as AppLocale,
          pathnameByLocale: Object.fromEntries(
            locales.map(candidateLocale => [
              candidateLocale,
              buildArticlesPageHref({
                locale: candidateLocale,
                page: normalizedPage,
                query: normalizedQuery,
                tag: normalizedTag,
              }),
            ]),
          ) as Partial<Record<AppLocale, string>>,
        });

  return {
    title,
    description: t('description'),
    alternates,
    robots:
      normalizedPage > 1
        ? {
            follow: true,
            index: false,
          }
        : undefined,
    pagination: {
      next: pageData.pagination.nextHref
        ? buildAbsoluteSiteUrl(pageData.pagination.nextHref)
        : null,
      previous: pageData.pagination.previousHref
        ? buildAbsoluteSiteUrl(pageData.pagination.previousHref)
        : null,
    },
  };
};
