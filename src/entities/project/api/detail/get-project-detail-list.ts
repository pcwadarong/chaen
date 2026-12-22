import { and, asc, desc, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { unstable_cacheLife as cacheLife, unstable_cacheTag as cacheTag } from 'next/cache';

import { PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import type { ProjectArchivePage } from '@/entities/project/model/types';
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
 * 상세 아카이브 추가 로드에서 다음 페이지 여부를 확인하기 위해 1건을 더 조회합니다.
 */
const PROJECT_ARCHIVE_PAGE_FETCH_EXTRA = 1;

/**
 * 현재 상세 프로젝트 주변 window를 계산할 때 한 번에 읽어올 최대 base row 수입니다.
 */
const PROJECT_ARCHIVE_WINDOW_MAX_ROWS = 1000;

type ProjectArchiveBaseRow = {
  display_order: number | null;
  id: string;
  publish_at: string;
  slug: string;
};

type ProjectArchiveTranslationSummaryRow = {
  description: string | null;
  locale: string;
  project_id: string;
  title: string;
};

type GetProjectDetailListOptions = {
  cursor?: string | null;
  limit?: number;
  locale: string;
};

type GetProjectDetailListWindowOptions = {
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

/**
 * 공개 프로젝트 base row를 `display_order -> publish_at -> id` 기준으로 조회합니다.
 */
const fetchProjectArchiveBaseRows = async ({
  offset,
  pageSize,
}: {
  offset?: number;
  pageSize?: number;
} = {}): Promise<ProjectArchiveBaseRow[]> => {
  const query = getDb()
    .select({
      display_order: projects.displayOrder,
      id: projects.id,
      publish_at: projects.publishAt,
      slug: projects.slug,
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
    .orderBy(asc(projects.displayOrder), desc(projects.publishAt), desc(projects.id));

  const rows =
    typeof offset === 'number' && typeof pageSize === 'number'
      ? await query.limit(pageSize + PROJECT_ARCHIVE_PAGE_FETCH_EXTRA).offset(offset)
      : await query.limit(PROJECT_ARCHIVE_WINDOW_MAX_ROWS);

  return rows as ProjectArchiveBaseRow[];
};

/**
 * 공개 프로젝트 id 집합에 대해 locale fallback 후보 번역을 한 번에 조회합니다.
 */
const fetchProjectArchiveTranslationsByIds = async (
  projectIds: string[],
  localeFallbackChain: string[],
): Promise<ProjectArchiveTranslationSummaryRow[]> => {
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
 * base row 순서를 유지하면서 상세 아카이브 항목에 locale fallback 번역을 결합합니다.
 */
const resolveProjectArchiveItemsWithLocaleFallback = async (
  baseRows: ProjectArchiveBaseRow[],
  locale: string,
): Promise<ProjectArchivePage['items']> => {
  if (baseRows.length === 0) return [];

  const localeFallbackChain = buildContentLocaleFallbackChain(locale);
  const translations = await fetchProjectArchiveTranslationsByIds(
    baseRows.map(row => row.id),
    localeFallbackChain,
  );

  const translationsByProjectId = new Map<string, ProjectArchiveTranslationSummaryRow[]>();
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
      publish_at: baseRow.publish_at,
      slug: baseRow.slug,
      title: preferredTranslation.title,
    };
  });
};

/**
 * 공개 상세 아카이브 목록을 base row + locale fallback 번역으로 조회합니다.
 */
const fetchProjectDetailListByLocaleFallback = async (
  locale: string,
  cursor: string | null | undefined,
  pageSize: number,
): Promise<ProjectArchivePage> => {
  const offset = parseOffsetCursor(cursor);
  const baseRows = await fetchProjectArchiveBaseRows({
    offset,
    pageSize,
  });

  const hasNextPage = baseRows.length > pageSize;
  const pageRows = hasNextPage ? baseRows.slice(0, pageSize) : baseRows;

  return {
    items: await resolveProjectArchiveItemsWithLocaleFallback(pageRows, locale),
    nextCursor: hasNextPage ? String(offset + pageSize) : null,
  };
};

/**
 * 프로젝트 상세 아카이브 목록을 `use cache`로 캐시합니다.
 */
const readCachedProjectDetailList = async (input: {
  cursor: string | null | undefined;
  normalizedLocale: string;
  pageSize: number;
}): Promise<ProjectArchivePage> => {
  'use cache';

  cacheTag(PROJECTS_CACHE_TAG);
  // 예약 발행(publish_at) 글이 태그 무효화 없이도 TTL로 노출되도록 함.
  cacheLife({ expire: 86400, revalidate: 3600, stale: 300 });

  return fetchProjectDetailListByLocaleFallback(
    input.normalizedLocale,
    input.cursor,
    input.pageSize,
  );
};

/**
 * 프로젝트 상세 좌측 아카이브 목록을 가져옵니다.
 */
export const getProjectDetailList = async ({
  cursor,
  limit,
  locale,
}: GetProjectDetailListOptions): Promise<ProjectArchivePage> => {
  const normalizedLocale = locale.toLowerCase();
  const pageSize = parseOffsetLimit(limit);

  return readCachedProjectDetailList({
    cursor,
    normalizedLocale,
    pageSize,
  });
};

/**
 * 현재 상세 프로젝트를 기준으로 자연스러운 위치의 초기 아카이브 slice를 구성합니다.
 */
export const getProjectDetailListWindow = async ({
  currentItem,
  limit,
  locale,
}: GetProjectDetailListWindowOptions): Promise<ProjectArchivePage> => {
  const pageSize = parseOffsetLimit(limit);
  const baseRows = await fetchProjectArchiveBaseRows();

  const currentIndex = baseRows.findIndex(row => row.id === currentItem.id);
  const fallbackStartIndex = parseOffsetCursor(null);
  const offset = Math.max(pageSize - 1, 0);
  /**
   * 현재 항목을 page window의 끝쪽에 두도록 시작 offset을 계산합니다.
   * 현재 항목을 찾지 못하면 기본 cursor 시작점(0)으로 폴백합니다.
   */
  const startIndex = currentIndex < 0 ? fallbackStartIndex : Math.max(0, currentIndex - offset);
  const windowRows = baseRows.slice(startIndex, startIndex + pageSize);
  const resolvedItems = await resolveProjectArchiveItemsWithLocaleFallback(windowRows, locale);

  return {
    items: resolvedItems,
    nextCursor:
      startIndex + resolvedItems.length < baseRows.length
        ? String(startIndex + resolvedItems.length)
        : null,
  };
};
