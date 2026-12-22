import { and, asc, desc, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import { PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import type { ProjectListItem, ProjectListPage } from '@/entities/project/model/types';
import { dedupeById } from '@/shared/lib/array/dedupe-by-id';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { projects, projectTranslations } from '@/shared/lib/db/schema';
import {
  buildContentLocaleFallbackChain,
  pickPreferredLocaleValue,
} from '@/shared/lib/i18n/content-locale-fallback';
import { parseOffsetCursor, parseOffsetLimit } from '@/shared/lib/pagination/offset-pagination';

import 'server-only';

/**
 * 다음 페이지 존재 여부를 판별하기 위해 pageSize보다 1개 더 조회합니다.
 */
const PROJECTS_PAGE_FETCH_EXTRA = 1;

type GetProjectsOptions = {
  cursor?: string | null;
  limit?: number;
  locale: string;
};

type ProjectPublicBaseRow = Pick<
  ProjectListItem,
  'id' | 'period_end' | 'period_start' | 'publish_at' | 'slug' | 'thumbnail_url'
> & {
  display_order: number | null;
};

type ProjectListTranslationSummaryRow = Pick<ProjectListItem, 'description' | 'title'> & {
  locale: string;
  project_id: string;
};

/**
 * 공개 프로젝트 base row를 `display_order -> publish_at -> id` 기준으로 조회합니다.
 */
const fetchPublicProjectBaseRows = async ({
  offset,
  pageSize,
}: {
  offset: number;
  pageSize: number;
}): Promise<ProjectPublicBaseRow[]> =>
  getDb()
    .select({
      display_order: projects.displayOrder,
      id: projects.id,
      period_end: projects.periodEnd,
      period_start: projects.periodStart,
      publish_at: projects.publishAt,
      slug: projects.slug,
      thumbnail_url: projects.thumbnailUrl,
    })
    .from(projects)
    .where(
      and(
        isNotNull(projects.publishAt),
        isNotNull(projects.slug),
        eq(projects.visibility, 'public'),
        lte(projects.publishAt, new Date().toISOString()),
      ),
    )
    .orderBy(asc(projects.displayOrder), desc(projects.publishAt), desc(projects.id))
    .limit(pageSize + PROJECTS_PAGE_FETCH_EXTRA)
    .offset(offset) as Promise<ProjectPublicBaseRow[]>;

/**
 * 공개 프로젝트 id 집합에 대해 locale fallback 후보 번역을 한 번에 조회합니다.
 */
const fetchProjectTranslationsByIds = async (
  projectIds: string[],
  localeFallbackChain: string[],
): Promise<ProjectListTranslationSummaryRow[]> => {
  if (projectIds.length === 0) return [];

  return getDb()
    .select({
      description: projectTranslations.description,
      locale: projectTranslations.locale,
      project_id: projectTranslations.projectId,
      title: projectTranslations.title,
    })
    .from(projectTranslations)
    .where(
      and(
        inArray(projectTranslations.projectId, projectIds),
        inArray(projectTranslations.locale, asContentLocales(localeFallbackChain)),
      ),
    );
};

/**
 * base row 순서를 유지하면서 각 프로젝트에 가장 적합한 locale 번역을 결합합니다.
 */
const resolveProjectItemsWithLocaleFallback = async (
  baseRows: ProjectPublicBaseRow[],
  locale: string,
): Promise<ProjectListItem[]> => {
  if (baseRows.length === 0) return [];

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  const translations = await fetchProjectTranslationsByIds(
    baseRows.map(row => row.id),
    localeFallbackChain,
  );
  const translationsByProjectId = new Map<string, ProjectListTranslationSummaryRow[]>();

  translations.forEach(row => {
    const rows = translationsByProjectId.get(row.project_id) ?? [];
    rows.push(row);
    translationsByProjectId.set(row.project_id, rows);
  });

  return baseRows.map(baseRow => {
    const translationRows = translationsByProjectId.get(baseRow.id) ?? [];
    const preferredTranslation = pickPreferredLocaleValue({
      locales: localeFallbackChain,
      resolveLocale: row => row.locale,
      rows: translationRows,
    });

    if (!preferredTranslation) {
      throw new Error(
        `[projects] 조회 가능한 번역이 없습니다. projectId=${baseRow.id} locales=${localeFallbackChain.join('>')}`,
      );
    }

    return {
      description: preferredTranslation.description,
      id: baseRow.id,
      period_end: baseRow.period_end,
      period_start: baseRow.period_start,
      publish_at: baseRow.publish_at,
      slug: baseRow.slug,
      thumbnail_url: baseRow.thumbnail_url,
      title: preferredTranslation.title,
    };
  });
};

/**
 * 공개 프로젝트 기본 목록을 base row + locale fallback 번역으로 조회합니다.
 */
const fetchProjectsByLocaleFallback = async (
  locale: string,
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ProjectListPage> => {
  const offset = parseOffsetCursor(cursor);
  const baseRows = await fetchPublicProjectBaseRows({
    offset,
    pageSize,
  });

  const hasNextPage = baseRows.length > pageSize;
  const pageRows = hasNextPage ? baseRows.slice(0, pageSize) : baseRows;

  return {
    items: dedupeById(await resolveProjectItemsWithLocaleFallback(pageRows, locale)),
    nextCursor: hasNextPage ? String(offset + pageSize) : null,
  };
};

/**
 * 프로젝트 목록 조회 결과를 `use cache`로 캐시합니다.
 */
const readCachedProjects = async (input: {
  cursor: string | null | undefined;
  normalizedLocale: string;
  pageSize: number;
}): Promise<ProjectListPage> => {
  'use cache';

  cacheTag(PROJECTS_CACHE_TAG);
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  return fetchProjectsByLocaleFallback(input.normalizedLocale, input.cursor, input.pageSize);
};

/**
 * 프로젝트 목록을 offset cursor 기반 페이지 단위로 조회합니다.
 */
export const getProjects = async ({
  cursor,
  limit,
  locale,
}: GetProjectsOptions): Promise<ProjectListPage> => {
  const normalizedLocale = locale.toLowerCase();
  const pageSize = parseOffsetLimit(limit);

  return readCachedProjects({
    cursor,
    normalizedLocale,
    pageSize,
  });
};
