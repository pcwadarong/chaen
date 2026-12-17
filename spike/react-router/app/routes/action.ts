import { getArticleCommentsPageAction } from '@/features/article-comment/server/article-comment-actions';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { getProjectDetailArchivePageAction } from '@/features/browse-project-archive/api/get-project-archive-page';
import {
  deleteGuestbookEntryAction,
  getGuestbookThreadsPage,
  submitGuestbookEntry,
  updateGuestbookEntryAction,
  verifyGuestbookSecretAction,
} from '@/features/guestbook-entry/server/guestbook-entry-actions';

import { isLocalDatabase } from '../is-local-database.server';

import type { Route } from './+types/action';

type EncodedArg = { formData: [string, string][] } | { value: unknown };

/** 조회수, 댓글 쓰기, 관리자 삭제는 목록에 없어서 실행되지 않습니다. */
const readActions = {
  getArticleCommentsPageAction,
  getArticleDetailArchivePageAction,
  getGuestbookThreadsPage,
  getProjectDetailArchivePageAction,
  verifyGuestbookSecretAction,
};
const writeActions = {
  deleteGuestbookEntryAction,
  submitGuestbookEntry,
  updateGuestbookEntryAction,
};

/** 쓰기는 이 컴퓨터의 가짜 DB에만 허용합니다. 운영 DB 주소로 실행하면 목록에서 빠집니다. */
const actions: Record<string, (...args: never[]) => Promise<unknown>> = {
  ...readActions,
  ...(isLocalDatabase && writeActions),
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
