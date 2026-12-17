import { getArticleCommentsPageAction } from '@/features/article-comment/server/article-comment-actions';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';

import type { Route } from './+types/action';

/** 운영 DB를 쓰므로 읽기 함수만 허용합니다. 조회수, 댓글, 삭제는 실행되지 않습니다. */
const readOnlyActions = { getArticleCommentsPageAction, getArticleDetailArchivePageAction };

export const action = async ({ request }: Route.ActionArgs) => {
  const { args, name } = (await request.json()) as { args: never[]; name: string };

  if (!Object.hasOwn(readOnlyActions, name)) {
    return Response.json({ data: null, errorMessage: 'spike: read only', ok: false });
  }

  const run = readOnlyActions[name as keyof typeof readOnlyActions] as (
    ...input: never[]
  ) => Promise<unknown>;

  return Response.json(await run(...args));
};
