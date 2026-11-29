/* @vitest-environment node */

import type { updateGalleryState as UpdateGalleryState } from '@/entities/gallery/api/gallery-store';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/shared/lib/supabase/service-role', () => ({
  createServiceRoleSupabaseClient: vi.fn(),
}));

const createStorage = () => {
  const bucket = {
    download: vi.fn(),
    list: vi.fn().mockResolvedValue({ data: [], error: null }),
    remove: vi.fn().mockResolvedValue({ error: null }),
    upload: vi.fn().mockResolvedValue({ error: null }),
  };
  const storage = {
    createBucket: vi.fn().mockResolvedValue({ error: null }),
    from: () => bucket,
    listBuckets: vi
      .fn()
      .mockResolvedValue({ data: [{ name: 'gallery-private', public: false }], error: null }),
  };
  vi.mocked(createServiceRoleSupabaseClient).mockReturnValue({ storage } as never);

  return { bucket, storage };
};

describe('updateGalleryState', () => {
  let updateGalleryState: typeof UpdateGalleryState;

  // 버킷 확인 결과를 모듈이 기억하므로, 테스트마다 모듈을 새로 불러옵니다.
  beforeEach(async () => {
    vi.resetModules();
    ({ updateGalleryState } = await import('@/entities/gallery/api/gallery-store'));
  });

  it('버킷이 없으면, 비공개 버킷을 만들고 저장해야 한다', async () => {
    const { bucket, storage } = createStorage();
    storage.listBuckets.mockResolvedValue({ data: [], error: null });

    await updateGalleryState(state => state);

    expect(storage.createBucket).toHaveBeenCalledWith('gallery-private', { public: false });
    expect(bucket.upload).toHaveBeenCalledTimes(1);
  });

  it('같은 이름의 버킷이 공개 상태이면, 저장을 거부해야 한다', async () => {
    const { bucket, storage } = createStorage();
    storage.listBuckets.mockResolvedValue({
      data: [{ name: 'gallery-private', public: true }],
      error: null,
    });

    await expect(updateGalleryState(state => state)).rejects.toThrow('공개 버킷');
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it.each([
    ['목록 조회가 실패하면', { data: null, error: { message: 'timeout' } }, null],
    [
      '내용 조회가 실패하면',
      { data: [{ name: '1.json' }], error: null },
      { data: null, error: { message: 'timeout' } },
    ],
    [
      '내용이 깨져 있으면',
      { data: [{ name: '1.json' }], error: null },
      { data: new Blob(['{"version":1}']), error: null },
    ],
  ])('%s, 빈 상태로 덮어쓰지 않아야 한다', async (_label, listResult, downloadResult) => {
    const { bucket } = createStorage();
    bucket.list.mockResolvedValue(listResult);
    bucket.download.mockResolvedValue(downloadResult);

    await expect(updateGalleryState(state => state)).rejects.toThrow();
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it('저장된 상태가 있으면, 그 상태를 바꿔 새 파일로 저장해야 한다', async () => {
    const { bucket } = createStorage();
    const state = createEmptyGalleryState();
    bucket.list.mockResolvedValue({ data: [{ name: '1.json' }], error: null });
    bucket.download.mockResolvedValue({ data: new Blob([JSON.stringify(state)]), error: null });

    const nextState = await updateGalleryState(current => ({
      ...current,
      halls: { ...current.halls, portfolio: { enabled: false } },
    }));

    expect(nextState.halls.portfolio.enabled).toBe(false);
    expect(bucket.upload.mock.calls[0][0]).not.toBe('state/1.json');
  });
});
