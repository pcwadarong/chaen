import {
  deleteArticleCommentAction,
  getArticleCommentsPageAction,
  submitArticleComment,
  updateArticleCommentAction,
} from '@/features/article-comment/server/article-comment-actions';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { getProjectDetailArchivePageAction } from '@/features/browse-project-archive/api/get-project-archive-page';
import {
  deleteGuestbookEntryAction,
  getGuestbookThreadsPage,
  submitGuestbookEntry,
  updateGuestbookEntryAction,
  verifyGuestbookSecretAction,
} from '@/features/guestbook-entry/server/guestbook-entry-actions';
import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';

import type { Route } from './+types/action';

type EncodedArg = { formData: [string, string][] } | { value: unknown };

/**
 * 브라우저가 부를 수 있는 서버 함수 목록입니다. 관리자 쓰기는 아직 Supabase를 써서 빠져 있습니다.
 * 방문자 쓰기는 D1에만 기록합니다. 시험 앱의 D1은 이 컴퓨터에만 있어 운영 데이터에 닿지 않습니다.
 */
const actions: Record<string, (...args: never[]) => Promise<unknown>> = {
  deleteArticleCommentAction,
  deleteGuestbookEntryAction,
  getArticleCommentsPageAction,
  getArticleDetailArchivePageAction,
  getGuestbookThreadsPage,
  getProjectDetailArchivePageAction,
  incrementArticleViewCountAction,
  submitArticleComment,
  submitGuestbookEntry,
  updateArticleCommentAction,
  updateGuestbookEntryAction,
  verifyGuestbookSecretAction,
};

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

  return Response.json(await actions[name](...(args.map(decode) as never[])));
};
