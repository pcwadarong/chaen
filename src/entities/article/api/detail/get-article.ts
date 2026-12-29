import { and, asc, eq, inArray, isNotNull, lte } from 'drizzle-orm';

import { mapArticle } from '@/entities/article/api/shared/map-article-translation';
import type { Article } from '@/entities/article/model/types';
import { getRelatedTagSlugs } from '@/entities/tag/api/query-tags';
import type { AppLocale } from '@/i18n/routing';
import { isValidLocale, locales } from '@/i18n/routing';
import { memoizePerRequest } from '@/shared/lib/cache/request-cache';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { localePriority } from '@/shared/lib/db/locale-priority';
import { articles, articleTranslations } from '@/shared/lib/db/schema';
import { buildContentLocaleFallbackChain } from '@/shared/lib/i18n/content-locale-fallback';

import 'server-only';

type ResolvedArticle = {
  availableLocales: AppLocale[];
  item: Article | null;
  resolvedLocale: string | null;
};

const EMPTY_RESULT: ResolvedArticle = {
  availableLocales: [],
  item: null,
  resolvedLocale: null,
};

/**
 * 공개 상세 경로로 들어온 slug를 내부 article id로 해석합니다.
 *
 * @param articleSlug - 주소창에 들어온 공개 slug
 * @returns 내부 article id, 없으면 null
 */
const resolveArticleId = async (articleSlug: string): Promise<string | null> => {
  const row = await getDb()
    .select({ id: articles.id })
    .from(articles)
    .where(
      and(
        eq(articles.slug, articleSlug),
        eq(articles.visibility, 'public'),
        isNotNull(articles.publishAt),
      ),
    )
    .get();

  return row?.id ?? null;
};

/**
 * 언어 대체 순서를 반영해 공개된 아티클 번역 하나를 고릅니다.
 * Supabase의 `get_article_translation_with_fallback` 함수와 같은 조건입니다.
 */
const fetchArticleTranslation = async (articleId: string, localeFallbackChain: string[]) =>
  getDb()
    .select({
      allow_comments: articles.allowComments,
      article_id: articleTranslations.articleId,
      content: articleTranslations.content,
      created_at: articles.createdAt,
      description: articleTranslations.description,
      id: articles.id,
      locale: articleTranslations.locale,
      publish_at: articles.publishAt,
      slug: articles.slug,
      thumbnail_url: articles.thumbnailUrl,
      title: articleTranslations.title,
      updated_at: articles.updatedAt,
      view_count: articles.viewCount,
      visibility: articles.visibility,
    })
    .from(articleTranslations)
    .innerJoin(articles, eq(articles.id, articleTranslations.articleId))
    .where(
      and(
        eq(articleTranslations.articleId, articleId),
        inArray(articleTranslations.locale, asContentLocales(localeFallbackChain)),
        eq(articles.visibility, 'public'),
        isNotNull(articles.publishAt),
        isNotNull(articles.slug),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    )
    .orderBy(asc(localePriority(articleTranslations.locale, localeFallbackChain)))
    .limit(1)
    .get();

const fetchArticleFromContentSchema = async (
  articleId: string,
  localeFallbackChain: string[],
): Promise<ResolvedArticle> => {
  const translation = await fetchArticleTranslation(articleId, localeFallbackChain);
  if (!translation) return EMPTY_RESULT;

  const [availableLocales, relatedTags] = await Promise.all([
    fetchAvailableArticleLocales(articleId),
    getRelatedTagSlugs({
      entityColumn: 'article_id',
      entityId: articleId,
      relationTable: 'article_tags',
    }),
  ]);

  const { allow_comments, content, description, title, ...base } = translation;

  return {
    availableLocales,
    item: mapArticle(
      {
        article_id: translation.article_id,
        articles: { ...base, allow_comments },
        content,
        description,
        title,
      },
      relatedTags.data,
    ),
    resolvedLocale: translation.locale.toLowerCase(),
  };
};

const fetchArticleByLocaleFallbackChain = async (
  articleSlug: string,
  localeFallbackChain: string[],
): Promise<ResolvedArticle> => {
  const articleId = await resolveArticleId(articleSlug);
  if (!articleId) return EMPTY_RESULT;

  return fetchArticleFromContentSchema(articleId, localeFallbackChain);
};

/**
 * 메타데이터와 화면이 같은 글을 읽어도 한 요청에서 한 번만 조회합니다.
 */
const fetchArticleOnce = memoizePerRequest(
  async (articleSlug: string, normalizedLocale: string): Promise<ResolvedArticle> =>
    fetchArticleByLocaleFallbackChain(
      articleSlug,
      buildContentLocaleFallbackChain(normalizedLocale),
    ),
);

/**
 * 아티클과 실제 선택된 locale을 함께 반환합니다.
 */
export const getResolvedArticle = async (
  articleSlug: string,
  targetLocale: string,
): Promise<ResolvedArticle> => {
  const normalizedLocale = targetLocale.toLowerCase();

  return fetchArticleOnce(articleSlug, normalizedLocale);
};

const fetchAvailableArticleLocales = async (articleId: string): Promise<AppLocale[]> => {
  const rows = await getDb()
    .select({ locale: articleTranslations.locale })
    .from(articleTranslations)
    .where(
      and(
        eq(articleTranslations.articleId, articleId),
        inArray(articleTranslations.locale, [...locales]),
      ),
    );

  return rows.map(row => row.locale.toLowerCase()).filter(isValidLocale);
};

/**
 * 아티클 상세 데이터를 가져옵니다.
 */
export const getArticle = async (
  articleSlug: string,
  targetLocale: string,
): Promise<Article | null> => {
  const result = await getResolvedArticle(articleSlug, targetLocale);
  return result.item;
};
