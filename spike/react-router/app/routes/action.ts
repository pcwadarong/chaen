import {
  deleteEditorDraftAction,
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import {
  publishResumeContentAction,
  saveResumeDraftAction,
} from '@/entities/resume/api/resume-editor-actions';
import {
  deleteArticleCommentAction,
  getArticleCommentsPageAction,
  submitArticleComment,
  updateArticleCommentAction,
} from '@/features/article-comment/server/article-comment-actions';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { getProjectDetailArchivePageAction } from '@/features/browse-project-archive/api/get-project-archive-page';
import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import {
  deleteGuestbookEntryAction,
  getGuestbookThreadsPage,
  submitGuestbookEntry,
  updateGuestbookEntryAction,
  verifyGuestbookSecretAction,
} from '@/features/guestbook-entry/server/guestbook-entry-actions';
import { deleteArticleAction } from '@/features/manage-article/api/delete-article';
import { updateArticleVisibilityAction } from '@/features/manage-article/api/update-article-visibility';
import {
  addArtworks,
  createTicket,
  deleteArtworks,
  deletePhotos,
  deleteTicket,
  loadGalleryState,
  loadPhotos,
  lockPhoto,
  moveArtworks,
  reissueTicket,
  reorderArtworks,
  requestArtworkUploads,
  requestPhotoUploads,
  savePlacement,
  setHallEnabled,
  setPhotoHall,
  unlockPhoto,
  updateArtworks,
  updatePhotos,
  updateTicket,
} from '@/features/manage-gallery/api/manage-gallery-actions';
import { deleteProjectAction } from '@/features/manage-project/api/delete-project';
import { updateProjectDisplayOrderAction } from '@/features/manage-project/api/update-project-display-order';
import { updateProjectVisibilityAction } from '@/features/manage-project/api/update-project-visibility';
import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { flushPublicCacheVersion } from '@/shared/lib/cache/request-cache';

import type { Route } from './+types/action';

type EncodedArg = { formData: [string, string][] } | { value: unknown };

/**
 * 브라우저가 부를 수 있는 서버 함수 목록입니다. 시험 앱의 D1은 이 컴퓨터에만 있어 운영 데이터에 닿지 않습니다.
 * 관리자 함수는 각자 첫 줄에서 관리자인지 확인합니다. 파일 올리기(갤러리 그림과 사진 포함)는 `api/*` 주소가 받습니다.
 */
const actions: Record<string, (...args: never[]) => Promise<unknown>> = {
  addArtworks,
  createTicket,
  deleteArticleAction,
  deleteArticleCommentAction,
  deleteArtworks,
  deleteEditorDraftAction,
  deleteGuestbookEntryAction,
  deletePhotos,
  deleteProjectAction,
  deleteTicket,
  enterGallery,
  getArticleCommentsPageAction,
  getArticleDetailArchivePageAction,
  getGuestbookThreadsPage,
  getProjectDetailArchivePageAction,
  incrementArticleViewCountAction,
  loadGalleryState,
  loadPhotos,
  lockPhoto,
  moveArtworks,
  publishEditorContentAction,
  publishResumeContentAction,
  reissueTicket,
  reorderArtworks,
  requestArtworkUploads,
  requestPhotoUploads,
  saveEditorDraftAction,
  savePlacement,
  saveResumeDraftAction,
  setHallEnabled,
  setPhotoHall,
  submitArticleComment,
  submitGuestbookEntry,
  unlockPhoto,
  updateArticleCommentAction,
  updateArticleVisibilityAction,
  updateArtworks,
  updateGuestbookEntryAction,
  updatePhotos,
  updateProjectDisplayOrderAction,
  updateProjectVisibilityAction,
  updateTicket,
  verifyGuestbookSecretAction,
};

/**
 * 관리자 함수가 화면에 알리려고 던지는 오류 모양입니다. 편집기 오류(`__EDITOR_ERROR__:코드:문구`, 이력서는 `__RESUME_EDITOR_ERROR__:`)와
 * `article.deleteFailed` 같은 코드만 그대로 넘기고, 그 밖의 오류(DB 오류 문구 등)는 감춥니다.
 */
const SHAREABLE_ERROR =
  /^(__EDITOR_ERROR__:|__RESUME_EDITOR_ERROR__:|[a-z]+\.[A-Za-z]+$|Forbidden$)/;

const decode = (arg: EncodedArg) => {
  if (!('formData' in arg)) return arg.value;
  const form = new FormData();
  arg.formData.forEach(([key, value]) => form.append(key, value));

  return form;
};

export const action = async ({ request }: Route.ActionArgs) => {
  // 다른 사이트가 방문자의 브라우저로 이 주소를 부르지 못하게 합니다.
  const origin = request.headers.get('Origin');
  // 샌드박스 iframe처럼 출처를 숨긴 요청은 주소 대신 `null`이라는 글자를 보냅니다.
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host) {
    return Response.json(null, { status: 403 });
  }

  const { args, name } = (await request.json()) as { args: EncodedArg[]; name: string };

  if (!Object.hasOwn(actions, name)) {
    return Response.json({ data: null, errorMessage: 'spike: not allowed', ok: false });
  }

  try {
    const result = await actions[name](...(args.map(decode) as never[]));
    await flushPublicCacheVersion();

    return Response.json(result);
  } catch (error) {
    // 삭제처럼 쓰고 나서 redirect()로 끝나는 함수도 있어, 던진 뒤에도 번호를 올립니다.
    await flushPublicCacheVersion();

    // 서버 함수 안의 redirect()는 Response를 던집니다. 브라우저가 그 주소로 옮겨 가도록 알려 줍니다.
    if (error instanceof Response && error.headers.has('Location')) {
      // 3xx로 답하면 React Router가 Location이 없는 리다이렉트로 보고 막아서, 본문의 표시로 알립니다.
      return Response.json({ __redirect: error.headers.get('Location') });
    }

    const message = error instanceof Error ? error.message : '';
    if (!SHAREABLE_ERROR.test(message)) console.error(`[action] ${name} failed`, error);

    return Response.json(
      { error: SHAREABLE_ERROR.test(message) ? message : 'action failed' },
      { status: 500 },
    );
  }
};
