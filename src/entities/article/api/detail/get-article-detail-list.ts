import { and, asc, desc, eq, gt, inArray, isNotNull, lte, or } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import { ARTICLES_CACHE_TAG } from '@/entities/article/model/cache-tags';
import type { ArticleArchivePage } from '@/entities/article/model/types';
import { resolvePublicContentPublishedAt } from '@/shared/lib/content/public-content';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { publishedBeforeCursor } from '@/shared/lib/db/public-content';
import { articles, articleTranslations } from '@/shared/lib/db/schema';
import {
  buildContentLocaleFallbackChain,
  pickPreferredLocaleValue,
} from '@/shared/lib/i18n/content-locale-fallback';
import {
  buildPublishedAtIdPage,
  parseKeysetLimit,
  parseLocaleAwarePublishedAtIdCursor,
  serializeLocaleAwarePublishedAtIdCursor,
} from '@/shared/lib/pagination/keyset-pagination';

import 'server-only';

type ArticleArchiveBaseRow = {
  id: string;
  publish_at: string;
  slug: string;
};

type ArticleArchiveTranslationSummaryRow = {
  article_id: string;
  description: string | null;
  locale: string;
  title: string;
};

type GetArticleDetailListOptions = {
  cursor?: string | null;
  limit?: number;
  locale: string;
};

type GetArticleDetailListWindowOptions = {
  currentItem: {
    description: string | null;
    id: string;
    publish_at: string;
    slug: string;
    title: string;
  };
  limit?: number;
  locale: string;
};

const publicArchiveColumns = {
  id: articles.id,
  publish_at: articles.publishAt,
  slug: articles.slug,
};

const isPublicArticle = () =>
  and(isNotNull(articles.publishAt), isNotNull(articles.slug), eq(articles.visibility, 'public'));

/**
 * 공개 아티클 base row를 `publish_at + id` 기준으로 조회합니다.
 */
const fetchArticleArchiveBaseRows = async (
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ArticleArchiveBaseRow[]> =>
  getDb()
    .select(publicArchiveColumns)
    .from(articles)
    .where(
      and(
        isPublicArticle(),
        publishedBeforeCursor(
          { id: articles.id, publishAt: articles.publishAt },
          parseLocaleAwarePublishedAtIdCursor(cursor),
          new Date().toISOString(),
        ),
      ),
    )
    .orderBy(desc(articles.publishAt), desc(articles.id))
    .limit(pageSize + 1) as Promise<ArticleArchiveBaseRow[]>;

/**
 * 현재 아티클보다 더 최신인 base row를 현재 글에 가까운 순서로 조회합니다.
 */
const fetchNewerArticleArchiveBaseRows = async (
  currentItem: GetArticleDetailListWindowOptions['currentItem'],
  pageSize: number,
): Promise<ArticleArchiveBaseRow[]> => {
  if (pageSize <= 0) return [];

  return getDb()
    .select(publicArchiveColumns)
    .from(articles)
    .where(
      and(
        isPublicArticle(),
        lte(articles.publishAt, new Date().toISOString()),
        or(
          gt(articles.publishAt, currentItem.publish_at),
          and(eq(articles.publishAt, currentItem.publish_at), gt(articles.id, currentItem.id)),
        ),
      ),
    )
    .orderBy(asc(articles.publishAt), asc(articles.id))
    .limit(pageSize) as Promise<ArticleArchiveBaseRow[]>;
};

/**
 * 공개 아티클 id 집합에 대해 locale fallback 후보 번역을 한 번에 조회합니다.
 */
const fetchArticleArchiveTranslationsByIds = async (
  articleIds: string[],
  localeFallbackChain: string[],
): Promise<ArticleArchiveTranslationSummaryRow[]> => {
  if (articleIds.length === 0) return [];

  return getDb()
    .select({
      article_id: articleTranslations.articleId,
      description: articleTranslations.description,
      locale: articleTranslations.locale,
      title: articleTranslations.title,
    })
    .from(articleTranslations)
    .where(
      and(
        inArray(articleTranslations.articleId, articleIds),
        inArray(articleTranslations.locale, asContentLocales(localeFallbackChain)),
      ),
    );
};

/**
 * base row 순서를 유지하면서 상세 아카이브 항목에 locale fallback 번역을 결합합니다.
 */
const resolveArticleArchiveItemsWithLocaleFallback = async (
  baseRows: ArticleArchiveBaseRow[],
  locale: string,
): Promise<ArticleArchivePage['items']> => {
  if (baseRows.length === 0) return [];

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  const translations = await fetchArticleArchiveTranslationsByIds(
    baseRows.map(row => row.id),
    localeFallbackChain,
  );

  const translationsByArticleId = new Map<string, ArticleArchiveTranslationSummaryRow[]>();
  translations.forEach(row => {
    const rows = translationsByArticleId.get(row.article_id) ?? [];
    rows.push(row);
    translationsByArticleId.set(row.article_id, rows);
  });

  return baseRows.map(baseRow => {
    const translationRows = translationsByArticleId.get(baseRow.id) ?? [];
    const preferredTranslation = pickPreferredLocaleValue({
      locales: localeFallbackChain,
      resolveLocale: row => row.locale,
      rows: translationRows,
    });

    if (!preferredTranslation) {
      throw new Error(
        `[articles] 조회 가능한 번역이 없습니다. articleId=${baseRow.id} locales=${localeFallbackChain.join('>')}`,
      );
    }

    return {
      description: preferredTranslation.description,
      id: baseRow.id,
      publish_at: baseRow.publish_at,
      slug: baseRow.slug,
      title: preferredTranslation.title,
    };
  });
};

/**
 * 공개 상세 아카이브 목록을 base row + locale fallback 번역으로 조회합니다.
 */
const fetchArticleDetailListByLocaleFallback = async (
  locale: string,
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ArticleArchivePage> => {
  const baseRows = await fetchArticleArchiveBaseRows(cursor, pageSize);

  const page = buildPublishedAtIdPage({
    limit: pageSize,
    rows: baseRows.map(row => ({
      ...row,
      publishedAt: resolvePublicContentPublishedAt(row),
    })),
  });

  return {
    items: await resolveArticleArchiveItemsWithLocaleFallback(
      page.items.map(({ publishedAt: _publishedAt, ...row }) => row),
      locale,
    ),
    nextCursor: page.nextCursor
      ? serializeLocaleAwarePublishedAtIdCursor({
          id: page.items.at(-1)!.id,
          locale,
          publishedAt: page.items.at(-1)!.publishedAt,
        })
      : null,
  };
};

/**
 * 아티클 상세 아카이브 목록을 `use cache`로 캐시합니다.
 */
const readCachedArticleDetailList = async (input: {
  cursor: string | null | undefined;
  normalizedLocale: string;
  pageSize: number;
}): Promise<ArticleArchivePage> => {
  'use cache';

  cacheTag(ARTICLES_CACHE_TAG);
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  const parsedCursor = parseLocaleAwarePublishedAtIdCursor(input.cursor);
  const requestedLocale = parsedCursor?.locale ?? input.normalizedLocale;

  return fetchArticleDetailListByLocaleFallback(requestedLocale, input.cursor, input.pageSize);
};

/**
 * 현재 항목 위쪽에 둘 초기 window slot 수를 계산합니다.
 *
 * 활성 항목을 viewport 25% 지점 근처에 두는 상세 아카이브 정책과 맞추기 위해
 * 전체 이웃 slot 중 일부만 위쪽에 배치하고, 나머지는 아래쪽 문맥에 우선 할당합니다.
 */
const getPreferredLeadingWindowSlotCount = (neighborSlots: number) => {
  if (neighborSlots <= 0) return 0;

  return Math.min(neighborSlots, Math.max(1, Math.round(neighborSlots * 0.25)));
};

/**
 * 아티클 상세 좌측 아카이브 목록의 cursor 기반 페이지를 가져옵니다.
 */
export const getArticleDetailList = async ({
  cursor,
  limit,
  locale,
}: GetArticleDetailListOptions): Promise<ArticleArchivePage> => {
  const normalizedLocale = locale.toLowerCase();
  const pageSize = parseKeysetLimit(limit);

  return readCachedArticleDetailList({
    cursor,
    normalizedLocale,
    pageSize,
  });
};

/**
 * 현재 상세 아티클을 기준으로 자연스러운 위치의 초기 아카이브 slice를 구성합니다.
 */
export const getArticleDetailListWindow = async ({
  currentItem,
  limit,
  locale,
}: GetArticleDetailListWindowOptions): Promise<ArticleArchivePage> => {
  const pageSize = parseKeysetLimit(limit);
  const neighborSlots = Math.max(pageSize - 1, 0);
  if (neighborSlots === 0) {
    return {
      items: [currentItem],
      nextCursor: null,
    };
  }

  const leadingSlots = getPreferredLeadingWindowSlotCount(neighborSlots);
  const trailingSlots = neighborSlots - leadingSlots;
  const olderCursor = serializeLocaleAwarePublishedAtIdCursor({
    id: currentItem.id,
    locale,
    publishedAt: currentItem.publish_at,
  });

  // olderPage 조회와 newer base row 조회는 서로 의존하지 않으므로 병렬로 실행합니다.
  let [olderPage, newerBaseRows] = await Promise.all([
    getArticleDetailList({
      cursor: olderCursor,
      limit: trailingSlots,
      locale,
    }),
    fetchNewerArticleArchiveBaseRows(currentItem, leadingSlots),
  ]);
  let newerItemsAscending = await resolveArticleArchiveItemsWithLocaleFallback(
    newerBaseRows,
    locale,
  );
  const currentNeighborCount = olderPage.items.length + newerItemsAscending.length;

  if (currentNeighborCount < neighborSlots) {
    const shortfall = neighborSlots - currentNeighborCount;

    if (olderPage.items.length < trailingSlots) {
      newerBaseRows = await fetchNewerArticleArchiveBaseRows(currentItem, leadingSlots + shortfall);

      newerItemsAscending = await resolveArticleArchiveItemsWithLocaleFallback(
        newerBaseRows,
        locale,
      );
    } else if (newerItemsAscending.length < leadingSlots) {
      olderPage = await getArticleDetailList({
        cursor: olderCursor,
        limit: trailingSlots + shortfall,
        locale,
      });
    }
  }

  return {
    items: [...newerItemsAscending.reverse(), currentItem, ...olderPage.items],
    nextCursor: olderPage.nextCursor,
  };
};
