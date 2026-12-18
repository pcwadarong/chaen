import { and, desc, eq, inArray, isNotNull, lte, ne } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import { ARTICLES_CACHE_TAG, createArticleCacheTag } from '@/entities/article/model/cache-tags';
import type { ArticleListItem } from '@/entities/article/model/types';
import { getRelatedTagIds } from '@/entities/tag/api/query-tags';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { articles, articleTags, articleTranslations } from '@/shared/lib/db/schema';
import { buildContentLocaleFallbackChain } from '@/shared/lib/i18n/content-locale-fallback';

import 'server-only';

type GetRelatedArticlesOptions = {
  articleId: string;
  limit?: number;
  locale: string;
};

type RelatedArticleTranslationRow = {
  article_id: string;
  created_at: string;
  description: string | null;
  locale: string;
  publish_at: string | null;
  slug: string | null;
  thumbnail_url: string | null;
  title: string;
};

const relatedArticleColumns = {
  article_id: articleTranslations.articleId,
  created_at: articles.createdAt,
  description: articleTranslations.description,
  locale: articleTranslations.locale,
  publish_at: articles.publishAt,
  slug: articles.slug,
  thumbnail_url: articles.thumbnailUrl,
  title: articleTranslations.title,
};

/**
 * 지금 공개된 글만 고릅니다. Supabase 접근 정책은 모든 행을 열어 두어,
 * 예전 코드는 비공개 글이나 예약 글이 관련 글에 섞일 수 있었습니다.
 */
const isPublishedArticle = () =>
  and(
    eq(articles.visibility, 'public'),
    isNotNull(articles.publishAt),
    isNotNull(articles.slug),
    lte(articles.publishAt, new Date().toISOString()),
  );

/**
 * 관련 글 노출 개수를 안전한 범위로 정규화합니다.
 */
const normalizeRelatedArticlesLimit = (limit?: number) => {
  if (!limit || !Number.isFinite(limit)) return 3;

  return Math.min(Math.max(Math.trunc(limit), 1), 6);
};

/**
 * locale fallback 우선순위에 맞춰 번역 한 건을 고릅니다.
 */
const pickBestTranslation = (
  rows: RelatedArticleTranslationRow[],
  localeFallbackChain: string[],
): RelatedArticleTranslationRow | null =>
  rows.slice().sort((left, right) => {
    const leftLocaleOrder = localeFallbackChain.indexOf(left.locale);
    const rightLocaleOrder = localeFallbackChain.indexOf(right.locale);

    if (leftLocaleOrder !== rightLocaleOrder) return leftLocaleOrder - rightLocaleOrder;

    return right.created_at.localeCompare(left.created_at);
  })[0] ?? null;

/**
 * 번역 행을 화면용 관련 아티클 요약으로 변환합니다.
 */
const toArticleListItem = (row: RelatedArticleTranslationRow): ArticleListItem | null => {
  if (!row.publish_at || !row.slug) return null;

  return {
    description: row.description,
    id: row.article_id,
    publish_at: row.publish_at,
    slug: row.slug,
    thumbnail_url: row.thumbnail_url,
    title: row.title,
  };
};

/**
 * 공통 태그 수를 기준으로 후보 article id를 정렬합니다.
 */
const sortCandidateArticleIdsBySharedTags = (
  sourceArticleId: string,
  rows: Array<{ article_id: string; tag_id: string }>,
): string[] => {
  const tagMatchesByArticleId = new Map<string, number>();

  rows.forEach(row => {
    if (row.article_id === sourceArticleId) return;

    tagMatchesByArticleId.set(row.article_id, (tagMatchesByArticleId.get(row.article_id) ?? 0) + 1);
  });

  return Array.from(tagMatchesByArticleId.entries())
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([articleId]) => articleId);
};

/**
 * 공통 태그 기반 후보 article id를 조회합니다.
 */
const fetchCandidateArticleIdsBySharedTags = async ({
  articleId,
}: {
  articleId: string;
}): Promise<string[]> => {
  const relatedTagIds = await getRelatedTagIds({
    entityColumn: 'article_id',
    entityId: articleId,
    relationTable: 'article_tags',
  });
  if (relatedTagIds.data.length === 0) return [];

  const data = await getDb()
    .select({ article_id: articleTags.articleId, tag_id: articleTags.tagId })
    .from(articleTags)
    .where(
      and(ne(articleTags.articleId, articleId), inArray(articleTags.tagId, relatedTagIds.data)),
    );

  return sortCandidateArticleIdsBySharedTags(articleId, data);
};

/**
 * 후보 article id 목록에서 locale fallback에 맞는 번역을 조회합니다.
 */
const fetchRelatedArticlesByIds = async ({
  articleIds,
  limit,
  locale,
}: {
  articleIds: string[];
  limit: number;
  locale: string;
}): Promise<ArticleListItem[]> => {
  if (articleIds.length === 0) return [];

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  const targetArticleIds = articleIds.slice(0, Math.max(limit * 4, limit));
  const data = await getDb()
    .select(relatedArticleColumns)
    .from(articleTranslations)
    .innerJoin(articles, eq(articles.id, articleTranslations.articleId))
    .where(
      and(
        inArray(articleTranslations.articleId, targetArticleIds),
        inArray(articleTranslations.locale, asContentLocales(localeFallbackChain)),
        isPublishedArticle(),
      ),
    );

  const translationsByArticleId = new Map<string, RelatedArticleTranslationRow[]>();
  data.forEach(row => {
    const rows = translationsByArticleId.get(row.article_id) ?? [];
    rows.push(row);
    translationsByArticleId.set(row.article_id, rows);
  });

  return targetArticleIds
    .map(candidateArticleId => translationsByArticleId.get(candidateArticleId) ?? [])
    .map(rows => pickBestTranslation(rows, localeFallbackChain))
    .flatMap(row => {
      if (!row) return [];

      const item = toArticleListItem(row);

      return item ? [item] : [];
    })
    .slice(0, limit);
};

/**
 * 최근 글을 fallback related articles로 조회합니다.
 */
const fetchRecentArticles = async ({
  articleId,
  limit,
  locale,
}: {
  articleId: string;
  limit: number;
  locale: string;
}): Promise<ArticleListItem[]> => {
  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  for (const candidateLocale of asContentLocales(localeFallbackChain)) {
    const data = await getDb()
      .select(relatedArticleColumns)
      .from(articleTranslations)
      .innerJoin(articles, eq(articles.id, articleTranslations.articleId))
      .where(
        and(
          eq(articleTranslations.locale, candidateLocale),
          ne(articleTranslations.articleId, articleId),
          isPublishedArticle(),
        ),
      )
      .orderBy(desc(articles.publishAt))
      .limit(limit);

    const items = data
      .flatMap(row => {
        const item = toArticleListItem(row);
        return item ? [item] : [];
      })
      .slice(0, limit);

    if (items.length > 0) return items;
  }

  return [];
};

/**
 * 공통 태그 수와 최신순 기준으로 관련 아티클을 조회합니다.
 */
export const getRelatedArticles = async ({
  articleId,
  limit,
  locale,
}: GetRelatedArticlesOptions): Promise<ArticleListItem[]> =>
  readCachedRelatedArticles({
    articleId,
    limit: normalizeRelatedArticlesLimit(limit),
    locale: locale.toLowerCase(),
  });

/**
 * 관련 아티클 조회 결과를 캐시합니다.
 */
const readCachedRelatedArticles = async ({
  articleId,
  limit,
  locale,
}: {
  articleId: string;
  limit: number;
  locale: string;
}): Promise<ArticleListItem[]> => {
  'use cache';

  cacheTag(ARTICLES_CACHE_TAG, createArticleCacheTag(articleId));
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  const candidateArticleIds = await fetchCandidateArticleIdsBySharedTags({
    articleId,
  });
  const sharedTagMatches = await fetchRelatedArticlesByIds({
    articleIds: candidateArticleIds,
    limit,
    locale,
  });

  if (sharedTagMatches.length > 0) return sharedTagMatches;

  return fetchRecentArticles({
    articleId,
    limit,
    locale,
  });
};
