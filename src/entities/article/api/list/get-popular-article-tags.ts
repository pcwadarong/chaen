import type { ArticleTagStat, LocalizedArticleTagStat } from '@/entities/article/model/types';
import {
  getAllRelatedTagIds,
  getTagLabelMapBySlugs,
  getTagSlugMap,
} from '@/entities/tag/api/query-tags';

import 'server-only';

type GetPopularArticleTagsOptions = {
  limit?: number;
  locale: string;
};

const DEFAULT_TAG_LIMIT = 12;

/**
 * 인기 태그 RPC limit 값을 안전한 범위로 정규화합니다.
 */
const normalizeTagLimit = (limit?: number) => {
  if (!limit || Number.isNaN(limit)) return DEFAULT_TAG_LIMIT;

  return Math.min(Math.max(Math.trunc(limit), 1), 30);
};

/**
 * relation table 기준 인기 아티클 태그를 빈도순으로 조회합니다.
 */
const readPopularArticleTags = async (
  normalizedLimit: number,
  normalizedLocale: string,
): Promise<ArticleTagStat[]> => {
  const relationTagIds = await getAllRelatedTagIds('article_tags');

  const tagCounts = new Map<string, number>();

  relationTagIds.data.forEach(tagId => {
    tagCounts.set(tagId, (tagCounts.get(tagId) ?? 0) + 1);
  });

  if (tagCounts.size === 0) {
    return [];
  }

  const tagSlugMap = await getTagSlugMap(Array.from(tagCounts.keys()));

  return Array.from(tagCounts.entries())
    .map(([tagId, articleCount]) => ({
      article_count: articleCount,
      tag: tagSlugMap.data.get(tagId) ?? '',
    }))
    .filter(item => item.tag.length > 0)
    .sort((left, right) => {
      if (right.article_count !== left.article_count) {
        return right.article_count - left.article_count;
      }

      return left.tag.localeCompare(right.tag, normalizedLocale);
    })
    .slice(0, normalizedLimit);
};

/**
 * relation table 기준 인기 아티클 태그를 조회합니다.
 */
export const getPopularArticleTags = async ({
  limit,
  locale,
}: GetPopularArticleTagsOptions): Promise<ArticleTagStat[]> => {
  const normalizedLimit = normalizeTagLimit(limit);
  const normalizedLocale = locale.toLowerCase();

  return readPopularArticleTags(normalizedLimit, normalizedLocale);
};

/**
 * 인기 태그 집계와 locale label 조회를 결합합니다. 라벨 조회가 집계 결과를 쓰므로 차례로 실행합니다.
 */
const readLocalizedPopularArticleTags = async (
  normalizedLocale: string,
): Promise<LocalizedArticleTagStat[]> => {
  const popularTags = await getPopularArticleTags({ locale: normalizedLocale });
  if (popularTags.length === 0) {
    return [];
  }

  const localizedTagLabels = await getTagLabelMapBySlugs({
    locale: normalizedLocale,
    slugs: popularTags.map(item => item.tag),
  });

  return popularTags.map(item => ({
    ...item,
    label: localizedTagLabels.data.get(item.tag) ?? item.tag,
  }));
};

/**
 * locale label이 결합된 인기 아티클 태그 목록을 조회합니다.
 */
export const getLocalizedPopularArticleTags = async ({
  locale,
}: {
  locale: string;
}): Promise<LocalizedArticleTagStat[]> => {
  const normalizedLocale = locale.toLowerCase();

  return readLocalizedPopularArticleTags(normalizedLocale);
};
