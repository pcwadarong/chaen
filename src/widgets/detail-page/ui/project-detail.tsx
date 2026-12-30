import React, { type ReactNode, Suspense, use } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import {
  getProjectDisplayMeta,
  type ProjectTechStackGroup,
} from '@/entities/project/model/get-project-display-meta';
import {
  type ProjectExternalLinkItem,
  resolveProjectExternalLinkItems,
} from '@/entities/project/model/project-external-links';
import type { Project, ProjectArchivePage } from '@/entities/project/model/types';
import {
  TECH_STACK_CATEGORY_ORDER,
  type TechStackCategory,
} from '@/entities/tech-stack/model/types';
import { deleteProjectAction } from '@/features/manage-project/api/delete-project';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { ChevronRightIcon, GithubIcon, GlobeIcon } from '@/shared/ui/icons/app-icons';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { AdminDetailActionsGate } from '@/widgets/detail-page/ui/admin-detail-actions-gate';
import { DetailMetaBar } from '@/widgets/detail-page/ui/detail-meta-bar';
import { DetailPageShell } from '@/widgets/detail-page/ui/detail-page-shell';

type ProjectDetailProps = {
  initialArchivePagePromise: Promise<ProjectArchivePage>;
  item: Project;
  locale: AppLocale;
  sidebarContent?: ReactNode;
};

type ProjectTechStackListProps = {
  ariaLabel: string;
  groups: ProjectTechStackGroup[];
};

type ProjectExternalLinkListProps = {
  githubUrl?: string | null;
  websiteUrl?: string | null;
};

type ProjectDetailNavigationProps = {
  currentItem: Project;
  initialArchivePagePromise: Promise<ProjectArchivePage>;
  nextLabel: string;
  previousLabel: string;
};

const LINK_ICONS = {
  github: GithubIcon,
  website: GlobeIcon,
} satisfies Record<ProjectExternalLinkItem['key'], typeof GithubIcon>;

/** 이웃 프로젝트에 공개 주소가 있으면 그 경로로, 없으면 프로젝트 ID로 연결합니다. */
const resolveProjectArchiveItemPath = (item: ProjectArchivePage['items'][number]) =>
  `/project/${item.slug ?? item.id}`;

/**
 * 프로젝트 상세 기술 스택 목록을 카테고리별 행으로 렌더링합니다.
 */
const ProjectTechStackList = ({ ariaLabel, groups }: ProjectTechStackListProps) => {
  if (groups.length === 0) return null;

  return (
    <dl aria-label={ariaLabel} className={techStackListClass}>
      {groups.map(group => (
        <div className={techStackRowClass} key={group.category}>
          <dt className={techStackCategoryClass}>{group.label}</dt>
          <dd className={techStackItemsClass}>
            {group.items.map(techStack => (
              <span className={techStackNameClass} key={techStack.id}>
                {techStack.name}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
};

/**
 * 프로젝트 상세 헤더 우측 외부 링크 아이콘 묶음을 렌더링합니다.
 */
const ProjectExternalLinkList = ({ githubUrl, websiteUrl }: ProjectExternalLinkListProps) => {
  const linkItems = resolveProjectExternalLinkItems({
    githubUrl,
    websiteUrl,
  }).map(item => ({
    ...item,
    icon: LINK_ICONS[item.key],
  }));

  if (linkItems.length === 0) return null;

  return (
    <div className={externalLinkWrapClass}>
      {linkItems.map(item => (
        <a
          className={externalLinkClass}
          href={item.href}
          key={item.key}
          rel="noreferrer noopener"
          target="_blank"
        >
          <item.icon aria-hidden="true" size="md" />
          <span className={srOnlyClass}>{item.label}</span>
        </a>
      ))}
    </div>
  );
};

/**
 * 프로젝트 상세 하단의 이전/다음 프로젝트 이동 네비게이션을 렌더링합니다.
 */
const ProjectDetailNavigation = ({
  currentItem,
  initialArchivePagePromise,
  nextLabel,
  previousLabel,
}: ProjectDetailNavigationProps) => {
  const archivePage = use(initialArchivePagePromise);
  const currentPathSegment = resolvePublicContentPathSegment(currentItem);
  const currentIndex = archivePage.items.findIndex(
    archiveItem => (archiveItem.slug ?? archiveItem.id) === currentPathSegment,
  );

  if (currentIndex < 0) return null;

  const previousItem = currentIndex > 0 ? archivePage.items[currentIndex - 1] : null;
  const nextItem =
    currentIndex < archivePage.items.length - 1 ? archivePage.items[currentIndex + 1] : null;

  if (!previousItem && !nextItem) return null;
  const showDivider = Boolean(previousItem && nextItem);

  return (
    <nav aria-label={`${previousLabel} / ${nextLabel}`} className={projectNavigationClass}>
      <div className={projectNavigationItemClass}>
        {previousItem ? (
          <Link
            className={cx(projectNavigationLinkClass, projectNavigationLeftLinkClass)}
            href={resolveProjectArchiveItemPath(previousItem)}
          >
            <span className={projectNavigationLabelClass}>{previousLabel}</span>
            <span className={projectNavigationValueClass}>
              <ChevronRightIcon
                aria-hidden="true"
                className={projectNavigationPreviousIconClass}
                size="sm"
              />
              <span className={projectNavigationTextClass}>{previousItem.title}</span>
            </span>
          </Link>
        ) : (
          <div
            aria-hidden="true"
            className={projectNavigationPlaceholderClass}
            data-align="start"
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className={projectNavigationDividerClass}
        data-visible={showDivider ? 'true' : 'false'}
      />
      <div className={projectNavigationItemClass}>
        {nextItem ? (
          <Link
            className={cx(projectNavigationLinkClass, projectNavigationRightLinkClass)}
            href={resolveProjectArchiveItemPath(nextItem)}
          >
            <span className={projectNavigationLabelClass}>{nextLabel}</span>
            <span className={projectNavigationValueClass}>
              <span className={projectNavigationTextClass}>{nextItem.title}</span>
              <ChevronRightIcon aria-hidden="true" size="sm" />
            </span>
          </Link>
        ) : (
          <div aria-hidden="true" className={projectNavigationPlaceholderClass} data-align="end" />
        )}
      </div>
    </nav>
  );
};

/**
 * 연구실과 개별 페이지에서 같은 프로젝트 본문과 이전·다음 링크를 보여 줍니다.
 * 아카이브가 있는 페이지에서만 목록으로 돌아가는 링크를 함께 표시합니다.
 */
export const ProjectDetail = ({
  initialArchivePagePromise,
  item,
  locale,
  sidebarContent,
}: ProjectDetailProps) => {
  const t = useTranslations('ProjectDetail');
  const detailUi = useTranslations('DetailUi');
  const techStackT = useTranslations('TechStack.category');

  if (!item.publish_at) {
    throw new Error(`[projects] 공개 프로젝트 publish_at이 없습니다. id=${item.id}`);
  }

  const techStackCategoryLabels = TECH_STACK_CATEGORY_ORDER.reduce(
    (labels, category) => ({
      ...labels,
      [category]: techStackT(category),
    }),
    {} as Record<TechStackCategory, string>,
  );
  const { periodText, techStackGroups } = getProjectDisplayMeta({
    categoryLabels: techStackCategoryLabels,
    item,
    locale,
    ongoingLabel: t('ongoing'),
  });
  const projectPathSegment = resolvePublicContentPathSegment(item);

  return (
    <DetailPageShell
      content={item.content}
      emptyArchiveText={detailUi('emptyArchive')}
      emptyContentText={t('emptyContent')}
      guestbookCtaText={detailUi('leaveGuestbookMessage')}
      heroDescription={item.description ?? t('emptySummary')}
      heroHomeHref={sidebarContent ? '/project' : undefined}
      heroHomeLabel={detailUi('backToList')}
      heroTitleAccessory={
        <ProjectExternalLinkList githubUrl={item.github_url} websiteUrl={item.website_url} />
      }
      hideAppFrameFooter
      locale={locale}
      metaBar={
        <DetailMetaBar
          actionSlot={
            <AdminDetailActionsGate
              deleteAction={deleteProjectAction.bind(null, {
                locale,
                projectId: item.id,
                projectSlug: projectPathSegment,
              })}
              editHref={`/admin/projects/${item.id}/edit`}
            />
          }
          copyFailedText={detailUi('copyFailed')}
          copiedText={detailUi('shareCopied')}
          locale={locale}
          primaryMetaScreenReaderText={`${t('periodLabel')} ${periodText}`}
          primaryMetaText={periodText}
          shareText={detailUi('share')}
        />
      }
      sidebarContent={sidebarContent}
      sidebarLabel={t('archiveLabel')}
      tagContent={
        techStackGroups.length > 0 ? (
          <ProjectTechStackList ariaLabel={t('tagSection')} groups={techStackGroups} />
        ) : undefined
      }
      title={item.title}
      bottomContent={
        <Suspense fallback={null}>
          <ProjectDetailNavigation
            currentItem={item}
            initialArchivePagePromise={initialArchivePagePromise}
            nextLabel={t('nextProject')}
            previousLabel={t('previousProject')}
          />
        </Suspense>
      }
    />
  );
};

const techStackListClass = css({
  display: 'grid',
  gap: '2',
  width: 'full',
  mx: 'auto',
  px: '4',
});

const externalLinkWrapClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
  alignItems: 'center',
  justifyContent: 'center',
});

const externalLinkClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'primary',
  transition: 'colors',
  _hover: {
    color: 'text',
  },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
  },
});

const projectNavigationClass = css({
  display: 'flex',
  alignItems: 'stretch',
  gap: '5',
  width: 'full',
  maxWidth: '[40rem]',
  mx: 'auto',
  mt: '10',
  pt: '8',
  borderTop: '[1px solid var(--colors-border)]',
});

const projectNavigationItemClass = css({
  flex: '1',
  minWidth: '0',
});

const projectNavigationLinkClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1',
  color: 'muted',
  textDecoration: 'none',
  transition: '[color 160ms ease]',
  _hover: {
    color: 'primary',
  },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
  },
});

const projectNavigationLeftLinkClass = css({
  alignItems: 'flex-start',
  textAlign: 'left',
});

const projectNavigationRightLinkClass = css({
  alignItems: 'flex-end',
  textAlign: 'right',
});

const projectNavigationPlaceholderClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1',
  color: 'muted',
  '&[data-align="start"]': {
    alignItems: 'flex-start',
    textAlign: 'left',
  },
  '&[data-align="end"]': {
    alignItems: 'flex-end',
    textAlign: 'right',
  },
});

const projectNavigationDividerClass = css({
  width: '[1px]',
  alignSelf: 'stretch',
  backgroundColor: 'border',
  '&[data-visible="false"]': {
    opacity: '0',
  },
});

const projectNavigationLabelClass = css({
  fontSize: 'xs',
  color: 'muted',
  lineHeight: 'tight',
});

const projectNavigationValueClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '1',
  minWidth: '0',
});

const projectNavigationPreviousIconClass = css({
  transform: 'rotate(180deg)',
});

const projectNavigationTextClass = css({
  fontSize: 'sm',
  fontWeight: 'medium',
  lineHeight: 'tight',
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const techStackRowClass = css({
  display: 'grid',
  gridTemplateColumns: '[3rem 1fr]',
  gap: '3',
  alignItems: 'start',
  textAlign: 'left',
});

const techStackCategoryClass = css({
  color: 'muted',
  fontSize: 'xs',
  fontWeight: 'semibold',
  lineHeight: 'snug',
  textTransform: 'uppercase',
});

const techStackItemsClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
  margin: '0',
});

const techStackNameClass = css({
  color: 'text',
  fontSize: 'sm',
  lineHeight: 'snug',
});
