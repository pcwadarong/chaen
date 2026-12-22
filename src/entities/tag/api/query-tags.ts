import { and, asc, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import type { TagOption } from '@/entities/tag/api/tag.types';
import { TAGS_CACHE_TAG } from '@/entities/tag/model/cache-tags';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { articles, articleTags, tags, tagTranslations } from '@/shared/lib/db/schema';

import 'server-only';

/**
 * 호출부 계약을 유지하려고 남긴 모양입니다. D1 구조는 이 앱이 직접 만들어 `schemaMissing`은 항상 false입니다.
 */
type TagSchemaResult<T> = {
  data: T;
  schemaMissing: boolean;
};

type TagRow = {
  id: string;
  slug: string;
};

// 프로젝트 태그 표는 없습니다. 프로젝트는 기술 스택(project_tech_stacks)으로 묶습니다.
type RelationTableName = 'article_tags';

type GetRelatedEntityIdsOptions = {
  entityColumn: 'article_id';
  relationTable: RelationTableName;
  tagId: string;
};

type GetRelatedTagIdsOptions = {
  entityColumn: 'article_id';
  entityId: string;
  relationTable: RelationTableName;
};

/**
 * 전체 태그 목록을 slug 기준 오름차순으로 조회합니다.
 */
export const getAllTags = async (): Promise<TagSchemaResult<TagRow[]>> => {
  const data = await getDb()
    .select({ id: tags.id, slug: tags.slug })
    .from(tags)
    .orderBy(asc(tags.slug));

  return { data, schemaMissing: false };
};

/**
 * slug로 태그 id를 조회합니다.
 *
 * 현재 런타임은 관계형 태그 스키마를 전제로 동작하므로,
 * 태그 테이블이 없으면 `schemaMissing`으로 상위 호출부에 전달합니다.
 */
export const getTagIdBySlug = async (slug: string): Promise<TagSchemaResult<string | null>> => {
  const row = await getDb().select({ id: tags.id }).from(tags).where(eq(tags.slug, slug)).get();

  return { data: row?.id ?? null, schemaMissing: false };
};

/**
 * relation table에서 특정 엔터티에 연결된 tag_id 목록을 가져옵니다.
 */
export const getRelatedTagIds = async ({
  entityId,
}: GetRelatedTagIdsOptions): Promise<TagSchemaResult<string[]>> => {
  const rows = await getDb()
    .select({ tagId: articleTags.tagId })
    .from(articleTags)
    .where(eq(articleTags.articleId, entityId));

  return { data: Array.from(new Set(rows.map(row => row.tagId))), schemaMissing: false };
};

/**
 * relation table에서 특정 태그에 연결된 엔터티 id 목록을 가져옵니다.
 */
export const getRelatedEntityIdsByTagId = async ({
  tagId,
}: GetRelatedEntityIdsOptions): Promise<TagSchemaResult<string[]>> => {
  const rows = await getDb()
    .select({ articleId: articleTags.articleId })
    .from(articleTags)
    .where(eq(articleTags.tagId, tagId));

  return { data: Array.from(new Set(rows.map(row => row.articleId))), schemaMissing: false };
};

/**
 * tag id 배열을 slug 맵으로 변환합니다.
 */
export const getTagSlugMap = async (
  tagIds: string[],
): Promise<TagSchemaResult<Map<string, string>>> => {
  if (tagIds.length === 0) return { data: new Map(), schemaMissing: false };

  const rows = await getDb()
    .select({ id: tags.id, slug: tags.slug })
    .from(tags)
    .where(inArray(tags.id, tagIds));

  return { data: new Map(rows.map(row => [row.id, row.slug])), schemaMissing: false };
};

/**
 * slug 목록을 locale별 표시 라벨 맵으로 변환하는 cached read입니다.
 */
const readCachedTagLabelMapBySlugs = async ({
  locale,
  normalizedSlugs,
}: {
  locale: string;
  normalizedSlugs: string[];
}): Promise<TagSchemaResult<Map<string, string>>> => {
  'use cache';

  cacheTag(TAGS_CACHE_TAG);
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  const rows = await getDb()
    .select({ label: tagTranslations.label, slug: tags.slug })
    .from(tags)
    .innerJoin(tagTranslations, eq(tagTranslations.tagId, tags.id))
    .where(
      and(
        inArray(tags.slug, normalizedSlugs),
        eq(tagTranslations.locale, asContentLocales([locale.toLowerCase()])[0]),
      ),
    );

  return { data: new Map(rows.map(row => [row.slug, row.label])), schemaMissing: false };
};

/**
 * slug 목록을 locale별 표시 라벨 맵으로 변환합니다.
 */
export const getTagLabelMapBySlugs = async ({
  locale,
  slugs,
}: {
  locale: string;
  slugs: string[];
}): Promise<TagSchemaResult<Map<string, string>>> => {
  const normalizedSlugs = Array.from(
    new Set(
      slugs
        .map(slug => slug.trim().toLowerCase())
        .filter((slug): slug is string => slug.length > 0),
    ),
  );

  if (normalizedSlugs.length === 0) {
    return { data: new Map(), schemaMissing: false };
  }

  return readCachedTagLabelMapBySlugs({
    locale,
    normalizedSlugs,
  });
};

/**
 * locale 라벨이 반영된 태그 선택 옵션 목록을 반환합니다.
 */
export const getTagOptionsByLocale = async (locale: string): Promise<TagOption[]> => {
  const allTags = await getAllTags();
  const tagLabelMap = await getTagLabelMapBySlugs({
    locale,
    slugs: allTags.data.map(tag => tag.slug),
  });

  return allTags.data.map(tag => ({
    ...tag,
    label: tagLabelMap.data.get(tag.slug) ?? tag.slug,
  }));
};

/**
 * 엔터티에 연결된 태그 slug 목록을 relation table 기준으로 조회합니다.
 */
export const getRelatedTagSlugs = async ({
  entityColumn,
  entityId,
  relationTable,
}: GetRelatedTagIdsOptions): Promise<TagSchemaResult<string[]>> => {
  const relatedTagIds = await getRelatedTagIds({
    entityColumn,
    entityId,
    relationTable,
  });

  if (relatedTagIds.schemaMissing) {
    return { data: [], schemaMissing: true };
  }

  const tagSlugMap = await getTagSlugMap(relatedTagIds.data);
  if (tagSlugMap.schemaMissing) {
    return { data: [], schemaMissing: true };
  }

  return {
    data: relatedTagIds.data
      .map(tagId => tagSlugMap.data.get(tagId))
      .filter((slug): slug is string => typeof slug === 'string'),
    schemaMissing: false,
  };
};

/**
 * 지금 공개된 글에 연결된 tag id를 글 하나당 한 번씩 모두 가져옵니다. 인기 태그 집계에 씁니다.
 *
 * Supabase 시절에는 표 전체를 세어 비공개 글이나 예약 글에만 달린 태그도 인기 태그에 들어갔고,
 * 누르면 빈 태그 페이지가 나왔습니다.
 */
export const getAllRelatedTagIds = async (
  _relationTable: RelationTableName,
): Promise<TagSchemaResult<string[]>> => {
  const rows = await getDb()
    .select({ tagId: articleTags.tagId })
    .from(articleTags)
    .innerJoin(articles, eq(articles.id, articleTags.articleId))
    .where(
      and(
        eq(articles.visibility, 'public'),
        isNotNull(articles.publishAt),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    );

  return { data: rows.map(row => row.tagId), schemaMissing: false };
};

/**
 * 공개 아티클에 실제 연결된 태그 slug 목록만 반환합니다.
 */
export const getPublicArticleTagSlugs = async (): Promise<TagSchemaResult<string[]>> => {
  const rows = await getDb()
    .selectDistinct({ slug: tags.slug })
    .from(articleTags)
    .innerJoin(tags, eq(tags.id, articleTags.tagId))
    .innerJoin(articles, eq(articles.id, articleTags.articleId))
    .where(
      and(
        eq(articles.visibility, 'public'),
        isNotNull(articles.publishAt),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    );

  return {
    data: Array.from(
      new Set(
        rows
          .map(row => row.slug.trim().toLowerCase())
          .filter((slug): slug is string => slug.length > 0),
      ),
    ).sort((left, right) => left.localeCompare(right)),
    schemaMissing: false,
  };
};
