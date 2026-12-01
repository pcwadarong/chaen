import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';

/**
 * draft 타입과 contentId 여부에 따라 이어쓰기 경로를 계산합니다.
 */
export const buildDraftContinueHref = (item: EditorDraftSummary) => {
  if (item.contentType === 'article') {
    return item.contentId
      ? `/admin/articles/${item.contentId}/edit`
      : `/admin/articles/new?draftId=${item.id}`;
  }

  if (item.contentType === 'project') {
    return item.contentId
      ? `/admin/projects/${item.contentId}/edit`
      : `/admin/projects/new?draftId=${item.id}`;
  }

  return `/admin/resume/edit?draftId=${item.id}`;
};
