import { and, eq, inArray, isNotNull, lte } from 'drizzle-orm';

import { getPublicArticleTagSlugs } from '@/entities/tag';
import { defaultLocale, locales } from '@/i18n/routing';
import { getDb } from '@/shared/lib/db/client';
import {
  articles,
  articleTranslations,
  projects,
  projectTranslations,
} from '@/shared/lib/db/schema';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';

/** sitemap.xml의 `<url>` 하나입니다. */
export type SitemapEntry = {
  alternates?: { languages: Record<string, string> };
  changeFrequency: 'monthly' | 'weekly';
  lastModified?: Date;
  priority: number;
  url: string;
};

/**
 * 수정 시각이 있으면 그 값을, 없으면 발행 시각을 sitemap의 마지막 수정일로 씁니다.
 */
const toLastModified = ({
  publish_at,
  updated_at,
}: {
  publish_at: string | null;
  updated_at: string | null;
}) => {
  const value = updated_at ?? publish_at;

  return value ? new Date(value) : undefined;
};

/**
 * locale별 홈 URL 엔트리를 생성합니다.
 */
const buildHomeEntries = (): SitemapEntry[] =>
  locales.map(locale => ({
    alternates: {
      languages: Object.fromEntries(
        locales.map(candidateLocale => [
          candidateLocale,
          buildAbsoluteSiteUrl(`/${candidateLocale}`),
        ]),
      ),
    },
    changeFrequency: 'weekly',
    lastModified: new Date(),
    priority: 1,
    url: buildAbsoluteSiteUrl(`/${locale}`),
  }));

/**
 * locale별 이력서 및 프로젝트 목록 URL 엔트리를 생성합니다.
 */
const buildArchiveEntries = (): SitemapEntry[] =>
  [defaultLocale].flatMap(locale => [
    {
      changeFrequency: 'monthly' as const,
      lastModified: new Date(),
      priority: 0.8,
      url: buildAbsoluteSiteUrl(
        buildLocalizedPathname({
          locale,
          pathname: '/resume',
        }),
      ),
    },
    {
      changeFrequency: 'weekly' as const,
      lastModified: new Date(),
      priority: 0.8,
      url: buildAbsoluteSiteUrl(
        buildLocalizedPathname({
          locale,
          pathname: '/project',
        }),
      ),
    },
  ]);

/**
 * `article_translations`를 읽어 locale별 아티클 상세 URL을 동적으로 생성합니다.
 */
const fetchArticleEntries = async (): Promise<SitemapEntry[]> => {
  const rows = await getDb()
    .select({
      locale: articleTranslations.locale,
      publish_at: articles.publishAt,
      slug: articles.slug,
      updated_at: articles.updatedAt,
    })
    .from(articleTranslations)
    .innerJoin(articles, eq(articles.id, articleTranslations.articleId))
    .where(
      and(
        inArray(articleTranslations.locale, [...locales]),
        eq(articles.visibility, 'public'),
        isNotNull(articles.publishAt),
        isNotNull(articles.slug),
        lte(articles.publishAt, new Date().toISOString()),
      ),
    )
    .catch(() => []);

  return rows.flatMap(row => {
    const articleSlug = row.slug?.trim();
    if (!articleSlug) return [];

    return [
      {
        changeFrequency: 'weekly' as const,
        lastModified: toLastModified(row),
        priority: 0.8,
        url: buildAbsoluteSiteUrl(`/${row.locale}/articles/${articleSlug}`),
      },
    ];
  });
};

/**
 * `project_translations`를 읽어 locale별 프로젝트 상세 URL을 동적으로 생성합니다.
 */
const fetchProjectEntries = async (): Promise<SitemapEntry[]> => {
  const rows = await getDb()
    .select({
      locale: projectTranslations.locale,
      publish_at: projects.publishAt,
      slug: projects.slug,
      updated_at: projects.updatedAt,
    })
    .from(projectTranslations)
    .innerJoin(projects, eq(projects.id, projectTranslations.projectId))
    .where(
      and(
        inArray(projectTranslations.locale, [...locales]),
        eq(projects.visibility, 'public'),
        isNotNull(projects.publishAt),
        isNotNull(projects.slug),
        lte(projects.publishAt, new Date().toISOString()),
      ),
    )
    .catch(() => []);

  return rows.flatMap(row => {
    const projectSlug = row.slug?.trim();
    if (!projectSlug) return [];

    return [
      {
        changeFrequency: 'monthly' as const,
        lastModified: toLastModified(row),
        priority: 0.8,
        url: buildAbsoluteSiteUrl(`/${row.locale}/project/${projectSlug}`),
      },
    ];
  });
};

/**
 * 공개 아티클 태그 아카이브 URL을 locale별로 생성합니다.
 */
const fetchArticleTagEntries = async (): Promise<SitemapEntry[]> => {
  const publicArticleTags = await getPublicArticleTagSlugs().catch(() => null);
  if (!publicArticleTags) return [];

  return publicArticleTags.data.flatMap(tagSlug =>
    locales.map(locale => ({
      alternates: {
        languages: Object.fromEntries(
          locales.map(candidateLocale => [
            candidateLocale,
            buildAbsoluteSiteUrl(
              buildLocalizedPathname({
                locale: candidateLocale,
                pathname: `/articles/tag/${tagSlug}`,
              }),
            ),
          ]),
        ),
      },
      changeFrequency: 'weekly' as const,
      lastModified: new Date(),
      priority: 0.7,
      url: buildAbsoluteSiteUrl(
        buildLocalizedPathname({
          locale,
          pathname: `/articles/tag/${tagSlug}`,
        }),
      ),
    })),
  );
};

/**
 * sitemap.xml에 넣을 공개 화면의 주소를 모두 모읍니다.
 */
export const getSitemapEntries = async (): Promise<SitemapEntry[]> => {
  const [archiveEntries, articleEntries, articleTagEntries, homeEntries, projectEntries] =
    await Promise.all([
      Promise.resolve(buildArchiveEntries()),
      fetchArticleEntries(),
      fetchArticleTagEntries(),
      Promise.resolve(buildHomeEntries()),
      fetchProjectEntries(),
    ]);

  return [
    ...homeEntries,
    ...archiveEntries,
    ...articleTagEntries,
    ...articleEntries,
    ...projectEntries,
  ];
};
