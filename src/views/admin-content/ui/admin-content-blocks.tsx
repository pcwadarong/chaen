'use client';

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
import { AdminTabs } from '@/shared/ui/admin-tabs/admin-tabs';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { IconButton, IconLink } from '@/shared/ui/icon-button/icon-button';
import {
  type AppIconComponent,
  ArrowUpIcon,
  CheckIcon,
  ContentIcon,
  EditIcon,
  PlusIcon,
  ProjectIcon,
} from '@/shared/ui/icons/app-icons';
import { LinkPendingIcon } from '@/shared/ui/link-pending/link-pending';
import { LockSwitch } from '@/shared/ui/lock-switch/lock-switch';
import { MenuItem, menuPanelClass } from '@/shared/ui/menu-item/menu-item';
import { Popover } from '@/shared/ui/popover/popover';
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
  draftCount: number;
  onChange: (tab: ContentTab) => void;
};

type ArticleListProps = {
  now: number;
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
  now: number;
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
  /** 공개 화면 주소입니다. 지금 볼 수 없는 글은 `null`입니다. */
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
        <ActionButton disabled={isSavingOrder} onClick={onCancelOrdering}>
          취소
        </ActionButton>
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

  if (activeTab === 'drafts') {
    return (
      <Popover
        panelClassName={menuPanelClass}
        panelLabel="새로 쓸 글"
        triggerAriaLabel="새로 쓰기"
        triggerClassName={actionButtonClass({ tone: 'primary' })}
        triggerContent={
          <>
            <PlusIcon {...iconProps} />
            새로 쓰기
          </>
        }
      >
        {({ closePopover }) => (
          <>
            <MenuItem
              href="/admin/articles/new"
              icon={<ContentIcon {...iconProps} />}
              onClick={() => closePopover({ restoreFocus: false })}
            >
              글
            </MenuItem>
            <MenuItem
              href="/admin/projects/new"
              icon={<ProjectIcon {...iconProps} />}
              onClick={() => closePopover({ restoreFocus: false })}
            >
              프로젝트
            </MenuItem>
          </>
        )}
      </Popover>
    );
  }

  const newContentHref = activeTab === 'projects' ? '/admin/projects/new' : '/admin/articles/new';

  return (
    <>
      {activeTab === 'projects' && canReorder ? (
        <ActionButton onClick={onStartOrdering}>순서 바꾸기</ActionButton>
      ) : null}
      <AppLink className={actionButtonClass({ tone: 'primary' })} href={newContentHref}>
        <LinkPendingIcon href={newContentHref}>
          <PlusIcon {...iconProps} />
        </LinkPendingIcon>
        {activeTab === 'projects' ? '새 프로젝트' : '새 글'}
      </AppLink>
    </>
  );
};

/**
 * 관리자 콘텐츠 탭 스위처를 렌더링합니다.
 */
export const AdminContentTabs = ({ activeTab, draftCount, onChange }: ContentTabsProps) => (
  <AdminTabs
    label="콘텐츠 유형"
    onChange={onChange}
    options={[
      { label: '글', value: 'articles' },
      { label: '프로젝트', value: 'projects' },
      { count: draftCount || undefined, label: '임시저장', value: 'drafts' },
    ]}
    value={activeTab}
  />
);

/**
 * 글이나 프로젝트 한 줄입니다. 제목은 공개된 원본으로, 연필은 고치는 화면으로 갑니다.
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
            <img
              alt=""
              className={thumbnailImageClass}
              decoding="async"
              height={80}
              loading="lazy"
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
        publicPath ? (
          // 줄마다 있는 링크라, 보이는 만큼 모두 미리 받지 않습니다.
          <AppLink className={adminRowLinkClass} href={publicPath} prefetch={false}>
            {item.title}
          </AppLink>
        ) : (
          item.title
        )
      }
    >
      <LockSwitch
        disabled={isPending}
        isOpen={isPublic}
        label={`${item.title} 공개`}
        onChange={isOpen => void onVisibilityChange(isOpen ? 'public' : 'private')}
      />
      <IconLink href={editHref} label={`${item.title} 수정`} size="sm">
        <EditIcon {...iconProps} />
      </IconLink>
    </AdminRow>
  );
};

/**
 * 관리자 아티클 목록을 렌더링합니다.
 */
export const AdminArticleList = ({
  now,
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
          publicPath={buildArticlePath(article, now)}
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
  now,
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
          publicPath={buildProjectPath(project, now)}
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
