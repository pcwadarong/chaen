'use client';

import React from 'react';

import type { AdminArticleListItem } from '@/entities/article/model/types';
import type { AdminProjectListItem } from '@/entities/project/model/types';
import type {
  AdminContentPageProps,
  ContentTab,
  VisibilityValue,
} from '@/views/admin-content/ui/admin-content-page.types';

type UseAdminContentPageStateParams = Pick<
  AdminContentPageProps,
  | 'articles'
  | 'onSaveProjectOrder'
  | 'onToggleArticleVisibility'
  | 'onToggleProjectVisibility'
  | 'projects'
>;

const VISIBILITY_FAILED_MESSAGE = '공개 상태를 바꾸지 못해 되돌렸어요. 다시 시도해주세요';

/**
 * 아티클 리스트가 같은 순서와 핵심 표시값을 유지하는지 얕게 비교합니다.
 */
const areArticleItemsEqual = (left: AdminArticleListItem[], right: AdminArticleListItem[]) =>
  left.length === right.length &&
  left.every((item, index) => {
    const target = right[index];

    return (
      item.id === target?.id &&
      item.slug === target.slug &&
      item.title === target.title &&
      item.visibility === target.visibility &&
      item.publish_at === target.publish_at &&
      item.view_count === target.view_count
    );
  });

/**
 * 프로젝트 리스트가 같은 순서와 핵심 표시값을 유지하는지 얕게 비교합니다.
 */
const areProjectItemsEqual = (left: AdminProjectListItem[], right: AdminProjectListItem[]) =>
  left.length === right.length &&
  left.every((item, index) => {
    const target = right[index];

    return (
      item.id === target?.id &&
      item.slug === target.slug &&
      item.title === target.title &&
      item.visibility === target.visibility &&
      item.publish_at === target.publish_at &&
      item.display_order === target.display_order
    );
  });

/**
 * 주어진 순서대로 프로젝트를 늘어놓습니다. 순서에 없는 프로젝트는 뒤에 둡니다.
 */
const sortByIds = (projects: readonly AdminProjectListItem[], ids: readonly string[]) => {
  const rankById = new Map(ids.map((id, index) => [id, index]));
  /** 순서에 없으면 맨 뒤의 값입니다. */
  const getRank = ({ id }: AdminProjectListItem) => rankById.get(id) ?? ids.length;

  return [...projects].sort((left, right) => getRank(left) - getRank(right));
};

/**
 * 관리자 콘텐츠 화면의 탭, 프로젝트 정렬, 공개 상태 변경을 한 곳에서 관리합니다.
 */
export const useAdminContentPageState = ({
  articles,
  onSaveProjectOrder,
  onToggleArticleVisibility,
  onToggleProjectVisibility,
  projects,
}: UseAdminContentPageStateParams) => {
  const [activeTab, setActiveTab] = React.useState<ContentTab>('projects');
  const [articleItems, setArticleItems] = React.useState(articles);
  const [articlePendingId, setArticlePendingId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isOrdering, setIsOrdering] = React.useState(false);
  const [isSavingOrder, setIsSavingOrder] = React.useState(false);
  const [orderedProjects, setOrderedProjects] = React.useState(projects);
  // 취소하면 돌아갈 순서입니다. 저장한 직후의 `projects`는 아직 이전 순서일 수 있어 따로 기억합니다.
  const [orderBeforeMove, setOrderBeforeMove] = React.useState<readonly string[] | null>(null);
  const [projectPendingId, setProjectPendingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setArticleItems(currentItems =>
      areArticleItemsEqual(currentItems, articles) ? currentItems : articles,
    );
  }, [articles]);

  React.useEffect(() => {
    setOrderedProjects(currentItems =>
      areProjectItemsEqual(currentItems, projects) ? currentItems : projects,
    );
  }, [projects]);

  /**
   * 실패 알림을 닫습니다.
   */
  const dismissError = React.useCallback(() => setErrorMessage(null), []);

  const hasOrderChanges =
    isOrdering &&
    orderBeforeMove !== null &&
    orderedProjects.some(({ id }, index) => id !== orderBeforeMove[index]);

  /**
   * 프로젝트 정렬 상태를 옮기기 전의 순서로 되돌리고 정렬 모드를 닫습니다.
   */
  const handleCancelOrdering = React.useCallback(() => {
    if (orderBeforeMove) {
      setOrderedProjects(currentProjects => sortByIds(currentProjects, orderBeforeMove));
    }
    setOrderBeforeMove(null);
    setIsOrdering(false);
  }, [orderBeforeMove]);

  /**
   * 탭을 옮깁니다. 저장하지 않은 순서가 있으면 먼저 묻고, 버리기로 하면 되돌린 뒤 옮깁니다.
   */
  const handleTabChange = React.useCallback(
    (tab: ContentTab) => {
      // 저장하는 동안 옮기면 성공했는지 알 수 없는 순서가 남습니다.
      if (tab === activeTab || isSavingOrder) return;
      if (hasOrderChanges && !window.confirm('저장하지 않은 순서가 있어요. 버리고 옮길까요?')) {
        return;
      }

      handleCancelOrdering();
      setActiveTab(tab);
    },
    [activeTab, handleCancelOrdering, hasOrderChanges, isSavingOrder],
  );

  /**
   * 프로젝트 정렬 모드에서 선택한 항목을 한 칸 위/아래로 이동합니다.
   */
  const moveProject = React.useCallback(
    (projectId: string, direction: 'down' | 'up') => {
      setOrderBeforeMove(current => current ?? orderedProjects.map(({ id }) => id));
      setOrderedProjects(currentProjects => {
        const currentIndex = currentProjects.findIndex(project => project.id === projectId);
        if (currentIndex < 0) return currentProjects;

        const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
        if (targetIndex < 0 || targetIndex >= currentProjects.length) {
          return currentProjects;
        }

        const nextProjects = [...currentProjects];
        const [targetProject] = nextProjects.splice(currentIndex, 1);
        nextProjects.splice(targetIndex, 0, targetProject);

        return nextProjects;
      });
    },
    [orderedProjects],
  );

  /**
   * 현재 정렬 상태를 서버 액션에 반영하고 정렬 모드를 종료합니다.
   */
  const handleSaveProjectOrder = React.useCallback(async () => {
    if (!onSaveProjectOrder) return;

    setErrorMessage(null);
    setIsSavingOrder(true);

    try {
      await onSaveProjectOrder(orderedProjects.map(project => project.id));
      setOrderBeforeMove(null);
      setIsOrdering(false);
    } catch {
      // 바꾼 순서를 잃지 않도록 정렬 모드에 남아 다시 저장할 수 있게 합니다.
      setErrorMessage('순서를 저장하지 못했어요. 다시 저장해주세요');
    } finally {
      setIsSavingOrder(false);
    }
  }, [onSaveProjectOrder, orderedProjects]);

  /**
   * 아티클 공개 상태를 낙관적으로 전환한 뒤 실패 시 원래 값으로 되돌립니다.
   */
  const handleArticleVisibilityChange = React.useCallback(
    async (article: AdminArticleListItem, visibility: VisibilityValue) => {
      if (!onToggleArticleVisibility || article.visibility === visibility) {
        return;
      }

      setErrorMessage(null);
      setArticlePendingId(article.id);
      setArticleItems(currentItems =>
        currentItems.map(currentItem =>
          currentItem.id === article.id ? { ...currentItem, visibility } : currentItem,
        ),
      );

      try {
        await onToggleArticleVisibility({
          articleId: article.id,
          articleSlug: article.slug ?? undefined,
          visibility,
        });
      } catch {
        setErrorMessage(VISIBILITY_FAILED_MESSAGE);
        setArticleItems(currentItems =>
          currentItems.map(currentItem =>
            currentItem.id === article.id
              ? {
                  ...currentItem,
                  visibility: article.visibility,
                }
              : currentItem,
          ),
        );
      } finally {
        setArticlePendingId(currentId => (currentId === article.id ? null : currentId));
      }
    },
    [onToggleArticleVisibility],
  );

  /**
   * 프로젝트 공개 상태를 낙관적으로 전환한 뒤 실패 시 원래 값으로 되돌립니다.
   */
  const handleProjectVisibilityChange = React.useCallback(
    async (project: AdminProjectListItem, visibility: VisibilityValue) => {
      if (!onToggleProjectVisibility || project.visibility === visibility) {
        return;
      }

      setErrorMessage(null);
      setProjectPendingId(project.id);
      setOrderedProjects(currentItems =>
        currentItems.map(currentItem =>
          currentItem.id === project.id ? { ...currentItem, visibility } : currentItem,
        ),
      );

      try {
        await onToggleProjectVisibility({
          projectId: project.id,
          projectSlug: project.slug ?? undefined,
          visibility,
        });
      } catch {
        setErrorMessage(VISIBILITY_FAILED_MESSAGE);
        setOrderedProjects(currentItems =>
          currentItems.map(currentItem =>
            currentItem.id === project.id
              ? {
                  ...currentItem,
                  visibility: project.visibility,
                }
              : currentItem,
          ),
        );
      } finally {
        setProjectPendingId(currentId => (currentId === project.id ? null : currentId));
      }
    },
    [onToggleProjectVisibility],
  );

  return {
    activeTab,
    articleItems,
    articlePendingId,
    dismissError,
    errorMessage,
    handleArticleVisibilityChange,
    handleCancelOrdering,
    handleProjectVisibilityChange,
    handleSaveProjectOrder,
    handleTabChange,
    hasOrderChanges,
    isOrdering,
    isSavingOrder,
    orderedProjects,
    projectPendingId,
    setIsOrdering,
    moveProject,
  };
};
