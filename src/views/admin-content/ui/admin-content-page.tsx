'use client';

import React from 'react';

import { ToastViewport } from '@/shared/ui/toast/toast';
import { useAdminContentPageState } from '@/views/admin-content/model/use-admin-content-page-state';
import { useOrderLeaveGuard } from '@/views/admin-content/model/use-order-leave-guard';
import {
  AdminArticleList,
  AdminContentHeaderAction,
  AdminContentTabs,
  AdminProjectList,
  AdminProjectOrderingList,
} from '@/views/admin-content/ui/admin-content-blocks';
import type { AdminContentPageProps } from '@/views/admin-content/ui/admin-content-page.types';
import { AdminConsolePage } from '@/widgets/admin-console';

/**
 * 관리자 콘텐츠 화면에서 탭, 정렬, 상태 변경 블록을 조립합니다.
 */
export const AdminContentPage = ({
  articles,
  now,
  onSaveProjectOrder,
  onToggleArticleVisibility,
  onToggleProjectVisibility,
  projects,
}: AdminContentPageProps) => {
  const {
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
    moveProject,
    orderedProjects,
    projectPendingId,
    setIsOrdering,
  } = useAdminContentPageState({
    articles,
    onSaveProjectOrder,
    onToggleArticleVisibility,
    onToggleProjectVisibility,
    projects,
  });

  useOrderLeaveGuard(hasOrderChanges);

  return (
    <AdminConsolePage
      action={
        <AdminContentHeaderAction
          activeTab={activeTab}
          canReorder={orderedProjects.length > 1}
          isOrdering={isOrdering}
          isSavingOrder={isSavingOrder}
          onCancelOrdering={handleCancelOrdering}
          onSaveProjectOrder={handleSaveProjectOrder}
          onStartOrdering={() => setIsOrdering(true)}
        />
      }
      title="Content"
    >
      <AdminContentTabs activeTab={activeTab} onChange={handleTabChange} />

      {activeTab === 'articles' ? (
        <AdminArticleList
          articleItems={articleItems}
          articlePendingId={articlePendingId}
          now={now}
          onArticleVisibilityChange={handleArticleVisibilityChange}
        />
      ) : isOrdering ? (
        <AdminProjectOrderingList
          isSavingOrder={isSavingOrder}
          moveProject={moveProject}
          orderedProjects={orderedProjects}
        />
      ) : (
        <AdminProjectList
          now={now}
          onProjectVisibilityChange={handleProjectVisibilityChange}
          orderedProjects={orderedProjects}
          projectPendingId={projectPendingId}
        />
      )}
      <ToastViewport
        closeLabel="알림 닫기"
        items={errorMessage ? [{ id: 'content-error', message: errorMessage, tone: 'error' }] : []}
        onClose={dismissError}
      />
    </AdminConsolePage>
  );
};
