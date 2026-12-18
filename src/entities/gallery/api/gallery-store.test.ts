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

describe('readGalleryState', () => {
  const STATE = JSON.stringify(createEmptyGalleryState());

  beforeEach(() => vi.resetModules());

  /**
   * 요청마다 새로 읽는 것처럼 상태를 읽습니다. 모듈을 새로 불러오므로 버킷도 같은 모듈 판에 끼웁니다.
   */
  const load = async (files: Record<string, string>) => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPrivate } = setTestFilesBuckets({ private: files });
    const get = vi.spyOn(filesPrivate.bucket, 'get');
    const list = vi.spyOn(filesPrivate.bucket, 'list');
    const { readGalleryState } = await import('@/entities/gallery/api/gallery-store');

    return { filesPrivate, get, list, read: readGalleryState };
  };

  it('최신 파일이 그대로면, 이름만 확인하고 내용을 다시 받지 않아야 한다', async () => {
    const { get, list, read } = await load({ 'gallery/state/2.json': STATE });

    await read();
    await read();

    expect(list).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('새 파일이 생기면, 기억한 내용을 쓰지 않고 새로 받아야 한다', async () => {
    const { filesPrivate, get, read } = await load({ 'gallery/state/1.json': STATE });

    await read();
    filesPrivate.put('gallery/state/2.json', STATE);
    await read();

    expect(get).toHaveBeenLastCalledWith('gallery/state/2.json');
  });

  it('상태 파일이 여러 쪽에 걸쳐 있으면, 이름이 가장 뒤인 파일을 읽어야 한다', async () => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const closed = createEmptyGalleryState();
    closed.halls.portfolio.enabled = false;
    setTestFilesBuckets(
      {
        private: {
          'gallery/state/1.json': STATE,
          'gallery/state/2.json': STATE,
          'gallery/state/3.json': JSON.stringify(closed),
          'gallery/state/readme.txt': 'x',
        },
      },
      { pageSize: 2 },
    );
    const { readGalleryState } = await import('@/entities/gallery/api/gallery-store');

    expect((await readGalleryState())?.halls.portfolio.enabled).toBe(false);
  });

  it('상태 파일이 하나도 없으면, 빈 상태를 돌려줘야 한다', async () => {
    const { read } = await load({});

    expect(await read()).toEqual(createEmptyGalleryState());
  });

  it('이름을 확인하지 못하면, 기억한 내용이 있어도 닫힘으로 처리해야 한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { list, read } = await load({ 'gallery/state/1.json': STATE });
    await read();

    list.mockRejectedValue(new Error('boom'));
    expect(await read()).toBeNull();
  });
});

describe('downloadGalleryThumbnail', () => {
  const ARTWORK = { contentType: 'image/jpeg' as const, id: 'a' };

  beforeEach(() => vi.resetModules());

  /**
   * 비공개 버킷에 있는 파일만 돌려주게 하고 작은 이미지를 읽습니다.
   */
  const read = async (files: Record<string, { body: string; contentType?: string }>) => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPrivate } = setTestFilesBuckets({ private: files });
    const get = vi.spyOn(filesPrivate.bucket, 'get');
    const { downloadGalleryThumbnail } = await import('@/entities/gallery/api/gallery-store');

    return { get, result: await downloadGalleryThumbnail(ARTWORK) };
  };

  it('만들어 둔 작은 이미지가 있으면, 큰 이미지를 읽지 않아야 한다', async () => {
    const { get, result } = await read({
      'gallery/artworks/a/thumb': { body: 'thumb', contentType: 'image/webp' },
    });

    expect(result).toMatchObject({ contentType: 'image/webp' });
    expect(await result?.file.text()).toBe('thumb');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('작은 이미지가 없으면, 벽에 거는 이미지를 원본 형식으로 돌려줘야 한다', async () => {
    const { result } = await read({ 'gallery/artworks/a/wall': { body: 'wall' } });

    expect(result).toMatchObject({ contentType: 'image/jpeg' });
    expect(await result?.file.text()).toBe('wall');
  });

  it('작품 파일이 없으면, null을 돌려줘야 한다', async () => {
    expect((await read({})).result).toBeNull();
  });
});

describe('downloadGalleryArtworkFile', () => {
  beforeEach(() => vi.resetModules());

  it('작품 파일은 공개 버킷이 아니라 비공개 버킷에서만 읽어야 한다', async () => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    setTestFilesBuckets({ public: { 'gallery/artworks/a/full': 'leak' } });
    const { downloadGalleryArtworkFile } = await import('@/entities/gallery/api/gallery-store');

    expect(await downloadGalleryArtworkFile('a', 'full')).toBeNull();
  });
});
