import { AsyncLocalStorage } from 'node:async_hooks';

import { bumpPublicCacheVersion } from '@/shared/lib/cache/public-cache-version';

type Memo = Map<unknown, Map<string, unknown>>;
type RequestScope = { memo: Memo; publicPagesChanged: boolean };

const requestScope = new AsyncLocalStorage<RequestScope>();

/** 요청 하나가 끝날 때까지 같은 조회를 한 번만 하게 하고, 공개 화면을 바꾼 쓰기가 있었는지 적습니다. */
export const runWithRequestMemo = <T>(run: () => T): T =>
  requestScope.run({ memo: new Map(), publicPagesChanged: false }, run);

/**
 * 시험 앱은 데이터가 아니라 완성된 HTML을 workers/app.ts에서 캐시합니다.
 * 다만 메타데이터와 화면이 같은 글을 따로 조회하므로, 한 요청 안의 중복만 없앱니다.
 */
export const unstable_cache =
  <Args extends unknown[], Result>(fn: (...args: Args) => Result) =>
  (...args: Args): Result => {
    const memo = requestScope.getStore()?.memo;
    if (!memo) return fn(...args);

    const results = memo.get(fn) ?? new Map<string, unknown>();
    memo.set(fn, results);
    const key = JSON.stringify(args);
    if (!results.has(key)) results.set(key, fn(...args));

    return results.get(key) as Result;
  };
export const unstable_cacheLife = () => {};
export const unstable_cacheTag = () => {};

/**
 * 서버 함수가 공개 화면을 다시 만들라고 하면 표시만 해 둡니다. 번호는 `flushPublicCacheVersion`이 한 번만 올립니다.
 * 관리자 화면은 HTML을 저장하지 않아 표시하지 않습니다.
 */
export const revalidatePath = (path: string) => {
  if (/^\/admin(\/|$)/.test(path)) return;
  const scope = requestScope.getStore();
  if (scope) scope.publicPagesChanged = true;
};

/** 공개 화면을 바꾸는 쓰기는 모두 그 화면 주소로 `revalidatePath`도 불러서, 태그는 따로 보지 않습니다. */
export const revalidateTag = () => {};

/**
 * 이번 요청에 공개 화면을 바꾼 쓰기가 있었으면 HTML 캐시 세대 번호를 올립니다.
 * 응답 전에 기다려야, 쓰기 직후 새로고침한 화면이 옛 캐시를 받지 않습니다.
 * 쓰기는 이미 끝났으니 번호를 못 올려도 실패로 답하지 않습니다. 그때는 캐시가 한 시간 뒤에 저절로 바뀝니다.
 */
export const flushPublicCacheVersion = async () => {
  const scope = requestScope.getStore();
  if (!scope?.publicPagesChanged) return;
  scope.publicPagesChanged = false;
  await bumpPublicCacheVersion().catch(error =>
    console.error('[html-cache] 세대 번호를 올리지 못했습니다.', error),
  );
};
