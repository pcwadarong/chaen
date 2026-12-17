import { AsyncLocalStorage } from 'node:async_hooks';

type Memo = Map<unknown, Map<string, unknown>>;

const requestMemo = new AsyncLocalStorage<Memo>();

/** 요청 하나가 끝날 때까지 같은 조회를 한 번만 하게 합니다. */
export const runWithRequestMemo = <T>(run: () => T): T => requestMemo.run(new Map(), run);

/**
 * 시험 앱은 데이터가 아니라 완성된 HTML을 workers/app.ts에서 캐시합니다.
 * 다만 메타데이터와 화면이 같은 글을 따로 조회하므로, 한 요청 안의 중복만 없앱니다.
 */
export const unstable_cache =
  <Args extends unknown[], Result>(fn: (...args: Args) => Result) =>
  (...args: Args): Result => {
    const memo = requestMemo.getStore();
    if (!memo) return fn(...args);

    const results = memo.get(fn) ?? new Map<string, unknown>();
    memo.set(fn, results);
    const key = JSON.stringify(args);
    if (!results.has(key)) results.set(key, fn(...args));

    return results.get(key) as Result;
  };
export const unstable_cacheLife = () => {};
export const unstable_cacheTag = () => {};
export const revalidatePath = () => {};
export const revalidateTag = () => {};
