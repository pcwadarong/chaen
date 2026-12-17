import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import React from 'react';

import { getProjectStaticSeedParams } from '@/entities/project/api/detail/get-project-static-seed-params';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { buildPathnameByLocale, resolveCanonicalLocale } from '@/shared/lib/seo/canonical';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildContentOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import {
  getProjectDetailArchivePageData,
  getProjectDetailShellData,
  ProjectDetailPage,
} from '@/views/project';

/**
 * 공개된 상세는 배포할 때 모두 만들고, 그 뒤에 발행한 것은 첫 요청 시 정적으로 생성합니다.
 */
export const generateStaticParams = async () => getProjectStaticSeedParams();

type ProjectDetailRouteProps = {
  params: Promise<{
    id: string;
    locale: string;
  }>;
};

/**
 * 프로젝트 상세 메타데이터를 생성합니다.
 */
export const generateMetadata = async ({ params }: ProjectDetailRouteProps): Promise<Metadata> => {
  const { id, locale } = await params;
  const [resolvedProject, t] = await Promise.all([
    getProjectDetailShellData({
      locale,
      projectSlug: id,
    }),
    getTranslations({ locale, namespace: 'ProjectDetail' }),
  ]);
  const { availableLocales, item, resolvedLocale } = resolvedProject;

  if (!item) return {};

  const projectPathSegment = resolvePublicContentPathSegment(item);
  const canonicalLocale = resolveCanonicalLocale({
    requestedLocale: locale as AppLocale,
    resolvedLocale,
  });
  const projectPath = buildLocalizedPathname({
    locale: canonicalLocale,
    pathname: `/project/${projectPathSegment}`,
  });
  const ogImageUrl = buildContentOgImageUrl(item.thumbnail_url);

  return {
    title: item.title,
    description: item.description ?? t('emptySummary'),
    alternates: buildLocaleAlternates({
      canonicalLocale,
      pathnameByLocale:
        availableLocales.length > 0
          ? Object.fromEntries(
              availableLocales.map(candidateLocale => [
                candidateLocale,
                buildLocalizedPathname({
                  locale: candidateLocale,
                  pathname: `/project/${projectPathSegment}`,
                }),
              ]),
            )
          : buildPathnameByLocale(candidateLocale =>
              buildLocalizedPathname({
                locale: candidateLocale,
                pathname: `/project/${projectPathSegment}`,
              }),
            ),
    }),
    openGraph: {
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
      type: 'website',
      url: buildAbsoluteSiteUrl(projectPath),
    },
    twitter: {
      card: 'summary_large_image',
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
    },
  };
};

/**
 * 프로젝트 상세 라우트 엔트리입니다.
 */
const ProjectDetailRoute = async ({ params }: ProjectDetailRouteProps) => {
  const { id, locale } = await params;
  const { item, resolvedLocale } = await getProjectDetailShellData({
    locale,
    projectSlug: id,
  });
  if (!item) notFound();
  const effectiveLocale = resolvedLocale ?? locale;

  const initialArchivePagePromise = getProjectDetailArchivePageData({
    item,
    locale: effectiveLocale,
  });

  return (
    <ProjectDetailPage
      initialArchivePagePromise={initialArchivePagePromise}
      item={item}
      locale={locale as AppLocale}
    />
  );
};

export default ProjectDetailRoute;
