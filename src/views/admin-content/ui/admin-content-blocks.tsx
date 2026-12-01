'use client';

import Image from 'next/image';
import Link from 'next/link';
import React from 'react';
import { css } from 'styled-system/css';

import type { AdminArticleListItem } from '@/entities/article/model/types';
import type { AdminProjectListItem } from '@/entities/project/model/types';
import { ActionButton, actionButtonClass } from '@/shared/ui/action-button/action-button';
import {
  adminEmptyClass,
  AdminList,
  AdminRow,
  adminRowLinkClass,
} from '@/shared/ui/admin-list/admin-list';
import { IconButton } from '@/shared/ui/icon-button/icon-button';
import {
  type AppIconComponent,
  ArrowUpIcon,
  CheckIcon,
  CloseIcon,
  ContentIcon,
  EditIcon,
  EyeIcon,
  PlusIcon,
  ProjectIcon,
  SortIcon,
} from '@/shared/ui/icons/app-icons';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { RowMenu } from '@/shared/ui/row-menu/row-menu';
import { Segmented } from '@/shared/ui/segmented/segmented';
import { buildArticlePath, buildProjectPath } from '@/views/admin-content/model/build-public-path';
import type {
  ContentTab,
  VisibilityValue,
} from '@/views/admin-content/ui/admin-content-page.types';

type HeaderActionProps = {
  activeTab: ContentTab;
  canReorder: boolean;
  isOrdering: boolean;
  isSavingOrder: boolean;
  onCancelOrdering: () => void;
  onSaveProjectOrder: () => Promise<void>;
  onStartOrdering: () => void;
};

type ContentTabsProps = {
  activeTab: ContentTab;
  onChange: (tab: ContentTab) => void;
};

type ArticleListProps = {
  articleItems: AdminArticleListItem[];
  articlePendingId: string | null;
  onArticleVisibilityChange: (
    article: AdminArticleListItem,
    visibility: VisibilityValue,
  ) => Promise<void>;
};

type ProjectOrderingListProps = {
  isSavingOrder: boolean;
  moveProject: (projectId: string, direction: 'down' | 'up') => void;
  orderedProjects: AdminProjectListItem[];
};

type ProjectListProps = {
  orderedProjects: AdminProjectListItem[];
  projectPendingId: string | null;
  onProjectVisibilityChange: (
    project: AdminProjectListItem,
    visibility: VisibilityValue,
  ) => Promise<void>;
};

type ContentRowProps = {
  editHref: string;
  fallbackIcon: AppIconComponent;
  isPending: boolean;
  item: AdminArticleListItem | AdminProjectListItem;
  meta: string;
  onVisibilityChange: (visibility: VisibilityValue) => Promise<void>;
  /** 공개 화면 주소입니다. 주소가 정해지지 않은 글은 `null`입니다. */
  publicPath: string | null;
};

const iconProps = { 'aria-hidden': true, color: 'current' } as const;

/**
 * ISO 날짜 문자열을 관리자 리스트용 짧은 날짜로 정리합니다.
 */
const formatDate = (value?: string | null) => (value ? value.slice(0, 10) : '-');

/**
 * 관리자 콘텐츠 헤더 액션과 프로젝트 정렬 액션을 렌더링합니다.
 * 보고 있는 탭에서 할 수 있는 일만 보여줍니다.
 */
export const AdminContentHeaderAction = ({
  activeTab,
  canReorder,
  isOrdering,
  isSavingOrder,
  onCancelOrdering,
  onSaveProjectOrder,
  onStartOrdering,
}: HeaderActionProps) => {
  if (activeTab === 'projects' && isOrdering) {
    return (
      <>
        <IconButton disabled={isSavingOrder} label="취소" onClick={onCancelOrdering}>
          <CloseIcon {...iconProps} />
        </IconButton>
        <ActionButton
          disabled={isSavingOrder}
          icon={<CheckIcon {...iconProps} />}
          onClick={() => void onSaveProjectOrder()}
          tone="primary"
        >
          {isSavingOrder ? '저장하는 중' : '저장'}
        </ActionButton>
      </>
    );
  }

  return (
    <>
      {activeTab === 'projects' && canReorder ? (
        <RowMenu
          items={[
            { icon: <SortIcon {...iconProps} />, label: '순서 바꾸기', onSelect: onStartOrdering },
          ]}
          label="프로젝트"
          size="md"
        />
      ) : null}
      <Link
        className={actionButtonClass({ tone: 'primary' })}
        href={activeTab === 'projects' ? '/admin/projects/new' : '/admin/articles/new'}
      >
        <PlusIcon {...iconProps} />
        {activeTab === 'projects' ? '새 프로젝트' : '새 아티클'}
      </Link>
    </>
  );
};

/**
 * 관리자 콘텐츠 탭 스위처를 렌더링합니다.
 */
export const AdminContentTabs = ({ activeTab, onChange }: ContentTabsProps) => (
  <Segmented
    label="콘텐츠 유형"
    onChange={onChange}
    options={[
      { label: 'Projects', value: 'projects' },
      { label: 'Articles', value: 'articles' },
    ]}
    value={activeTab}
  />
);

/**
 * 글이나 프로젝트 한 줄입니다. 제목을 누르면 고치는 화면으로 갑니다.
 */
const ContentRow = ({
  editHref,
  fallbackIcon: FallbackIcon,
  isPending,
  item,
  meta,
  onVisibilityChange,
  publicPath,
}: ContentRowProps) => {
  const isPublic = item.visibility !== 'private';

  return (
    <AdminRow
      isDimmed={!isPublic}
      media={
        <span className={thumbnailClass}>
          {item.thumbnail_url ? (
            <Image
              alt=""
              className={thumbnailImageClass}
              height={80}
              src={item.thumbnail_url}
              width={80}
            />
          ) : (
            <FallbackIcon {...iconProps} />
          )}
        </span>
      }
      meta={meta}
      title={
        <Link className={adminRowLinkClass} href={editHref}>
          {item.title}
        </Link>
      }
    >
      <LockSwitch
        disabled={isPending}
        isOpen={isPublic}
        label={`${item.title} 공개`}
        onChange={isOpen => void onVisibilityChange(isOpen ? 'public' : 'private')}
      />
      <RowMenu
        items={[
          { href: editHref, icon: <EditIcon {...iconProps} />, label: '수정' },
          ...(publicPath
            ? [{ href: publicPath, icon: <EyeIcon {...iconProps} />, label: '보기' }]
            : []),
        ]}
        label={item.title}
      />
    </AdminRow>
  );
};

/**
 * 관리자 아티클 목록을 렌더링합니다.
 */
export const AdminArticleList = ({
  articleItems,
  articlePendingId,
  onArticleVisibilityChange,
}: ArticleListProps) =>
  articleItems.length === 0 ? (
    <p className={adminEmptyClass}>아직 아티클이 없어요</p>
  ) : (
    <AdminList label="아티클">
      {articleItems.map(article => (
        <ContentRow
          editHref={`/admin/articles/${article.id}/edit`}
          fallbackIcon={ContentIcon}
          isPending={articlePendingId === article.id}
          item={article}
          key={article.id}
          meta={`조회 ${(article.view_count ?? 0).toLocaleString('ko-KR')}`}
          onVisibilityChange={visibility => onArticleVisibilityChange(article, visibility)}
          publicPath={buildArticlePath(article)}
        />
      ))}
    </AdminList>
  );

/**
 * 프로젝트 정렬 모드의 이동 리스트를 렌더링합니다.
 */
export const AdminProjectOrderingList = ({
  isSavingOrder,
  moveProject,
  orderedProjects,
}: ProjectOrderingListProps) => (
  <AdminList label="프로젝트 순서">
    {orderedProjects.map((project, index) => (
      <AdminRow
        key={project.id}
        media={<span className={orderClass}>{index + 1}</span>}
        title={project.title}
      >
        <span className={moveButtonsClass}>
          <IconButton
            disabled={index === 0 || isSavingOrder}
            label={`${project.title} 위로 이동`}
            onClick={() => moveProject(project.id, 'up')}
          >
            <ArrowUpIcon {...iconProps} />
          </IconButton>
          <IconButton
            disabled={index === orderedProjects.length - 1 || isSavingOrder}
            label={`${project.title} 아래로 이동`}
            onClick={() => moveProject(project.id, 'down')}
          >
            <ArrowUpIcon {...iconProps} className={arrowDownIconClass} />
          </IconButton>
        </span>
      </AdminRow>
    ))}
  </AdminList>
);

/**
 * 관리자 프로젝트 목록을 렌더링합니다.
 */
export const AdminProjectList = ({
  orderedProjects,
  projectPendingId,
  onProjectVisibilityChange,
}: ProjectListProps) =>
  orderedProjects.length === 0 ? (
    <p className={adminEmptyClass}>아직 프로젝트가 없어요</p>
  ) : (
    <AdminList label="프로젝트">
      {orderedProjects.map(project => (
        <ContentRow
          editHref={`/admin/projects/${project.id}/edit`}
          fallbackIcon={ProjectIcon}
          isPending={projectPendingId === project.id}
          item={project}
          key={project.id}
          meta={formatDate(project.publish_at)}
          onVisibilityChange={visibility => onProjectVisibilityChange(project, visibility)}
          publicPath={buildProjectPath(project)}
        />
      ))}
    </AdminList>
  );

const thumbnailClass = css({
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  width: '9',
  height: '9',
  overflow: 'hidden',
  borderRadius: 'lg',
  background: 'surfaceMuted',
  '& [stroke]': { color: 'muted', strokeWidth: '[1.75]' },
});

const thumbnailImageClass = css({ width: 'full', height: 'full', objectFit: 'cover' });

const orderClass = css({
  flex: 'none',
  width: '5',
  color: 'muted',
  fontSize: 'sm',
  fontVariantNumeric: 'tabular-nums',
});

const moveButtonsClass = css({ flex: 'none', display: 'inline-flex' });

const arrowDownIconClass = css({ transform: 'rotate(180deg)' });
