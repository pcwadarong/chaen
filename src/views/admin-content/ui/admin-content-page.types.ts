import type { AdminArticleListItem } from '@/entities/article/model/types';
import type { EditorDraftSummary } from '@/entities/editor/api/editor.types';
import type { AdminProjectListItem } from '@/entities/project/model/types';
import type { DeleteDraft } from '@/widgets/admin-drafts';

/**
 * 관리자 콘텐츠 화면에서 활성화할 탭 종류입니다.
 *
 * - `articles`: 아티클 리스트 관리 탭
 * - `projects`: 프로젝트 리스트 및 순서 관리 탭
 * - `drafts`: 쓰다 만 글과 프로젝트 탭. 이력서의 임시저장은 이력서 화면에 있습니다.
 */
export type ContentTab = 'articles' | 'drafts' | 'projects';

/**
 * 관리자 콘텐츠 화면에서 사용하는 공개 상태 값입니다.
 *
 * - `public`: 공개 상태
 * - `private`: 비공개 상태
 */
export type VisibilityValue = 'private' | 'public';

/**
 * 관리자 콘텐츠 페이지가 필요로 하는 서버 데이터와 액션 계약입니다.
 *
 * `articles`와 `projects`는 각각 관리자 리스트에 바로 렌더링할 요약 항목 배열입니다.
 * `onSaveProjectOrder`는 정렬된 프로젝트 id 배열(`orderedProjectIds: string[]`)을 받아
 * 서버에 저장하고 `Promise<void>`를 반환해야 합니다.
 * `onToggleArticleVisibility`는 `{ articleId, articleSlug, visibility }` 형태 입력을 받아
 * 아티클 공개 상태를 변경하고 `Promise<void>`를 반환해야 합니다.
 * `onToggleProjectVisibility`는 `{ projectId, projectSlug, visibility }` 형태 입력을 받아
 * 프로젝트 공개 상태를 변경하고 `Promise<void>`를 반환해야 합니다.
 */
export type AdminContentPageProps = {
  activeTab: ContentTab;
  drafts: EditorDraftSummary[];
  onDeleteDraft?: DeleteDraft;
  /** 보는 탭은 주소에 남으므로, 바꾸는 일은 라우트가 합니다. */
  onTabChange: (tab: ContentTab) => void;
  /** 서버가 화면을 만든 시각입니다. */
  now: number;
  articles: AdminArticleListItem[];
  onSaveProjectOrder?: (orderedProjectIds: string[]) => Promise<void>;
  onToggleArticleVisibility?: (input: {
    articleId: string;
    articleSlug?: string;
    visibility: VisibilityValue;
  }) => Promise<void>;
  onToggleProjectVisibility?: (input: {
    projectId: string;
    projectSlug?: string;
    visibility: VisibilityValue;
  }) => Promise<void>;
  projects: AdminProjectListItem[];
};
