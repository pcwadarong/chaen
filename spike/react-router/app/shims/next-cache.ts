// 시험 앱은 데이터가 아니라 완성된 HTML을 workers/app.ts에서 캐시합니다.
export const unstable_cache = <T>(fn: T): T => fn;
export const unstable_cacheLife = () => {};
export const unstable_cacheTag = () => {};
export const revalidatePath = () => {};
export const revalidateTag = () => {};
