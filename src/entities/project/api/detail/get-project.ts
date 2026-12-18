import { and, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { unstable_cache } from 'next/cache';

import { mapProject } from '@/entities/project/api/shared/map-project-translation';
import { PROJECTS_CACHE_TAG } from '@/entities/project/model/cache-tags';
import type { Project } from '@/entities/project/model/types';
import { getProjectTechStackMap } from '@/entities/tech-stack/api/query-tech-stacks';
import type { AppLocale } from '@/i18n/routing';
import { isValidLocale, locales } from '@/i18n/routing';
import { getDb } from '@/shared/lib/db/client';
import { asContentLocales } from '@/shared/lib/db/content-locale';
import { projects, projectTranslations } from '@/shared/lib/db/schema';
import {
  buildContentLocaleFallbackChain,
  pickPreferredLocaleValue,
} from '@/shared/lib/i18n/content-locale-fallback';

import 'server-only';

type ResolvedProject = {
  availableLocales: AppLocale[];
  item: Project | null;
  resolvedLocale: string | null;
};

const EMPTY_RESULT: ResolvedProject = {
  availableLocales: [],
  item: null,
  resolvedLocale: null,
};

/**
 * 공개 상세 경로로 들어온 slug를 내부 project id로 해석합니다.
 *
 * @param projectSlug - 주소창에서 받은 공개 slug
 * @returns 내부 project id, 없으면 null
 */
const resolveProjectId = async (projectSlug: string): Promise<string | null> => {
  const row = await getDb()
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(
        eq(projects.slug, projectSlug),
        eq(projects.visibility, 'public'),
        isNotNull(projects.publishAt),
        // 예전 대체 경로는 이 조건이 없어 예약한 프로젝트를 주소로 미리 열 수 있었습니다.
        lte(projects.publishAt, new Date().toISOString()),
      ),
    )
    .get();

  return row?.id ?? null;
};

/**
 * 언어 대체 순서를 반영해 프로젝트 번역 하나를 고릅니다.
 *
 * Supabase의 `get_project_translation_with_fallback` 함수는 없는 열(`projects.allow_comments`)을 읽어
 * 늘 실패했고, 운영은 번역 표를 직접 읽는 대체 경로로 동작했습니다. 이 함수는 그 대체 경로를 옮긴 것이고,
 * 공개 여부는 `resolveProjectId`가 먼저 확인합니다.
 */
const fetchProjectFromTranslationRows = async (
  projectId: string,
  localeFallbackChain: string[],
): Promise<ResolvedProject> => {
  const rows = await getDb()
    .select({
      content: projectTranslations.content,
      created_at: projects.createdAt,
      description: projectTranslations.description,
      display_order: projects.displayOrder,
      github_url: projects.githubUrl,
      id: projects.id,
      locale: projectTranslations.locale,
      period_end: projects.periodEnd,
      period_start: projects.periodStart,
      project_id: projectTranslations.projectId,
      publish_at: projects.publishAt,
      slug: projects.slug,
      thumbnail_url: projects.thumbnailUrl,
      title: projectTranslations.title,
      visibility: projects.visibility,
      website_url: projects.websiteUrl,
    })
    .from(projectTranslations)
    .innerJoin(projects, eq(projects.id, projectTranslations.projectId))
    .where(
      and(
        eq(projectTranslations.projectId, projectId),
        inArray(projectTranslations.locale, asContentLocales(localeFallbackChain)),
      ),
    );

  const preferredTranslation = pickPreferredLocaleValue({
    locales: localeFallbackChain,
    resolveLocale: row => row.locale,
    rows,
  });

  if (!preferredTranslation) return EMPTY_RESULT;

  const [availableLocales, techStacksByProjectId] = await Promise.all([
    fetchAvailableProjectLocales(projectId),
    getProjectTechStackMap([projectId]).catch(error => {
      console.error('[projects] Failed to load tech stacks for project', {
        error,
        projectId,
      });

      return new Map();
    }),
  ]);

  const { content, description, locale, project_id, title, ...base } = preferredTranslation;

  return {
    availableLocales,
    item: mapProject(
      { content, description, locale, project_id, projects: base, title },
      techStacksByProjectId.get(projectId) ?? [],
    ),
    resolvedLocale: locale.toLowerCase(),
  };
};

/**
 * 단일 프로젝트 조회 결과를 `unstable_cache`로 캐시합니다.
 *
 * `revalidateTag('projects')`로 전체 프로젝트 캐시를 무효화할 수 있습니다.
 */
const fetchCachedProject = unstable_cache(
  async (projectSlug: string, normalizedLocale: string): Promise<ResolvedProject> => {
    const projectId = await resolveProjectId(projectSlug);
    if (!projectId) return EMPTY_RESULT;

    return fetchProjectFromTranslationRows(
      projectId,
      buildContentLocaleFallbackChain(normalizedLocale),
    );
  },
  ['project'],
  {
    revalidate: 3600,
    tags: [PROJECTS_CACHE_TAG],
  },
);

/**
 * 프로젝트와 실제 선택된 locale을 함께 반환합니다.
 */
export const getResolvedProject = async (
  projectSlug: string,
  targetLocale: string,
): Promise<ResolvedProject> => {
  const normalizedLocale = targetLocale.toLowerCase();

  return fetchCachedProject(projectSlug, normalizedLocale);
};

const fetchAvailableProjectLocales = async (projectId: string): Promise<AppLocale[]> => {
  const rows = await getDb()
    .select({ locale: projectTranslations.locale })
    .from(projectTranslations)
    .where(
      and(
        eq(projectTranslations.projectId, projectId),
        inArray(projectTranslations.locale, [...locales]),
      ),
    );

  return rows.map(row => row.locale.toLowerCase()).filter(isValidLocale);
};

/**
 * 프로젝트 상세 데이터를 On-demand ISR 태그 기반으로 캐시해서 가져옵니다.
 * `revalidateTag('projects')` 또는 `revalidateTag('project:{id}')`로 즉시 갱신할 수 있습니다.
 */
export const getProject = async (
  projectSlug: string,
  targetLocale: string,
): Promise<Project | null> => {
  const result = await getResolvedProject(projectSlug, targetLocale);
  return result.item;
};
