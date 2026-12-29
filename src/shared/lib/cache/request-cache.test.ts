// @vitest-environment node
import { bumpPublicCacheVersion } from '@/shared/lib/cache/public-cache-version';
import {
  flushPublicCacheVersion,
  memoizePerRequest,
  revalidatePath,
  runWithRequestMemo,
} from '@/shared/lib/cache/request-cache';

vi.mock('@/shared/lib/cache/public-cache-version', () => ({
  bumpPublicCacheVersion: vi.fn(async () => {}),
}));

describe('request cache', () => {
  it('같은 인자의 조회는 한 요청에서 한 번만 하고, 다음 요청에서는 다시 한다', async () => {
    const read = vi.fn(async (slug: string) => slug);
    const readOnce = memoizePerRequest(read);
    const visit = () => runWithRequestMemo(() => Promise.all([readOnce('a'), readOnce('a')]));

    await visit();
    expect(read).toHaveBeenCalledTimes(1);
    await visit();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('공개 화면을 여러 번 바꿔도 HTML 캐시 번호는 한 번만 올린다', async () => {
    await runWithRequestMemo(async () => {
      revalidatePath('/ko/articles');
      revalidatePath('/en/articles');
      await flushPublicCacheVersion();
      await flushPublicCacheVersion();
    });

    expect(bumpPublicCacheVersion).toHaveBeenCalledTimes(1);
  });

  it('관리자 화면만 바뀌면 HTML 캐시 번호를 올리지 않는다', async () => {
    await runWithRequestMemo(async () => {
      revalidatePath('/admin/drafts');
      await flushPublicCacheVersion();
    });

    expect(bumpPublicCacheVersion).not.toHaveBeenCalled();
  });
});
