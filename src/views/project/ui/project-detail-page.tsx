import React, { Suspense, use } from 'react';
import { useTranslations } from 'use-intl';

import type { Project, ProjectArchivePage } from '@/entities/project/model/types';
import { getProjectDetailArchivePageAction } from '@/features/browse-project-archive/api/get-project-archive-page';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildBreadcrumbJsonLd, buildProjectJsonLd } from '@/shared/lib/seo/structured-data';
import { JsonLd } from '@/shared/ui/seo/JsonLd';
import { DetailArchiveFeed } from '@/widgets/detail-page/archive/feed';
import { DetailArchiveSidebarSkeleton } from '@/widgets/detail-page/ui/detail-page-section-skeletons';
import { ProjectDetail } from '@/widgets/detail-page/ui/project-detail';

type ProjectDetailPageProps = {
  initialArchivePagePromise: Promise<ProjectArchivePage>;
  item: Project;
  locale: AppLocale;
};

type ProjectArchiveSidebarProps = {
  currentItem: Project;
  emptyText: string;
  initialPage: ProjectArchivePage;
  loadErrorText: string;
  loadMoreEndText: string;
  loadingText: string;
  locale: AppLocale;
  retryText: string;
  selectedPathSegment: string;
};

type DeferredProjectArchiveSidebarProps = Omit<ProjectArchiveSidebarProps, 'initialPage'> & {
  initialArchivePagePromise: Promise<ProjectArchivePage>;
};

/**
 * 프로젝트 상세 좌측 아카이브 블록을 렌더링합니다.
 *
 * @param props 현재 프로젝트를 포함해 좌측 아카이브가 유지해야 하는 링크 정보와
 * 로딩/오류 문구를 전달합니다.
 * @param props.currentItem 현재 보고 있는 프로젝트입니다.
 * @param props.emptyText 아카이브가 비어 있을 때 출력할 문구입니다.
 * @param props.initialPage 현재 프로젝트를 포함한 초기 아카이브 slice입니다.
 * @param props.loadErrorText 아카이브 첫 페이지 또는 추가 로드 실패 시 보여줄 문구입니다.
 * @param props.loadMoreEndText 더 이상 불러올 항목이 없을 때 스크린리더에 알릴 문구입니다.
 * @param props.loadingText 추가 로드 중 상태 문구입니다.
 * @param props.locale 연도 표기와 archive page action에 전달할 locale입니다.
 * @param props.retryText bootstrap 또는 추가 로드 실패 후 다시 시도 버튼에 사용할 문구입니다.
 * @param props.selectedPathSegment 현재 상세 경로의 slug 또는 id입니다.
 * @returns 현재 프로젝트 주변 문맥을 포함한 좌측 아카이브 피드 React 노드를 반환합니다.
 */
const ProjectArchiveSidebar = ({
  currentItem,
  emptyText,
  initialPage,
  loadErrorText,
  loadMoreEndText,
  loadingText,
  locale,
  retryText,
  selectedPathSegment,
}: ProjectArchiveSidebarProps) => (
  <DetailArchiveFeed
    activeItemViewportOffsetRatio={0.25}
    currentItem={currentItem}
    emptyText={emptyText}
    hrefBasePath="/project"
    initialPage={initialPage}
    loadErrorText={loadErrorText}
    loadPageAction={getProjectDetailArchivePageAction}
    loadMoreEndText={loadMoreEndText}
    loadingText={loadingText}
    locale={locale}
    pinCurrentItemToTop={false}
    retryText={retryText}
    selectedPathSegment={selectedPathSegment}
  />
);

/**
 * 프로젝트 상세 좌측 아카이브를 Suspense 경계 안에서 비동기로 렌더링합니다.
 *
 * `initialArchivePagePromise`가 resolve되면 `ProjectArchiveSidebar`에 `initialPage`로 전달합니다.
 * Promise가 reject되면 가장 가까운 Error Boundary로 전파됩니다.
 * 나머지 props는 `ProjectArchiveSidebarProps`에서 `initialPage`를 제외한 값이 그대로 전달됩니다.
 *
 * @param props - `DeferredProjectArchiveSidebarProps` 참조.
 * @param props.initialArchivePagePromise - resolve 시 아카이브 초기 페이지를 반환하는 Promise입니다.
 * Suspense 경계 내에서 소비되므로 컴포넌트 외부에서 미리 시작해야 합니다.
 * @param props - 나머지 `ProjectArchiveSidebarProps` (currentItem, locale 등)가 전달됩니다.
 * @returns Suspense 경계 안에서 렌더링되는 `ProjectArchiveSidebar` React 노드를 반환합니다.
 */
const DeferredProjectArchiveSidebar = ({
  initialArchivePagePromise,
  ...props
}: DeferredProjectArchiveSidebarProps) => {
  const initialPage = use(initialArchivePagePromise);

  return <ProjectArchiveSidebar {...props} initialPage={initialPage} />;
};

/** 개별 프로젝트 주소에서만 검색용 구조화 데이터와 좌측 아카이브를 본문에 더합니다. */
export const ProjectDetailPage = ({
  initialArchivePagePromise,
  item,
  locale,
}: ProjectDetailPageProps) => {
  const t = useTranslations('ProjectDetail');
  const projectT = useTranslations('Project');
  const detailUi = useTranslations('DetailUi');
  const navigationT = useTranslations('Navigation');

  const projectTagLabels = (item.tech_stacks ?? []).map(techStack => techStack.name);
  const projectPathSegment = resolvePublicContentPathSegment(item);
  const projectPath = buildLocalizedPathname({
    locale,
    pathname: `/project/${projectPathSegment}`,
  });
  const structuredData = [
    buildBreadcrumbJsonLd([
      {
        name: navigationT('home'),
        path: buildLocalizedPathname({ locale }),
      },
      {
        name: navigationT('project'),
        path: buildLocalizedPathname({ locale, pathname: '/project' }),
      },
      {
        name: item.title,
        path: projectPath,
      },
    ]),
    buildProjectJsonLd({
      createdAt: item.created_at,
      description: item.description ?? t('emptySummary'),
      locale,
      path: projectPath,
      tags: projectTagLabels,
      thumbnailUrl: item.thumbnail_url,
      title: item.title,
    }),
  ];

  return (
    <>
      <JsonLd data={structuredData} />
      <ProjectDetail
        item={item}
        locale={locale}
        initialArchivePagePromise={initialArchivePagePromise}
        sidebarContent={
          <Suspense fallback={<DetailArchiveSidebarSkeleton />}>
            <DeferredProjectArchiveSidebar
              currentItem={item}
              emptyText={detailUi('emptyArchive')}
              initialArchivePagePromise={initialArchivePagePromise}
              loadErrorText={projectT('loadError')}
              loadMoreEndText={projectT('loadMoreEnd')}
              loadingText={projectT('loading')}
              locale={locale}
              retryText={projectT('retry')}
              selectedPathSegment={projectPathSegment}
            />
          </Suspense>
        }
      />
    </>
  );
};
