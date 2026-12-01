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
   * 요청마다 새로 읽는 것처럼 상태를 읽습니다.
   */
  const load = async () => {
    const { readGalleryState } = await import('@/entities/gallery/api/gallery-store');

    return readGalleryState;
  };

  it('최신 파일이 그대로면, 이름만 확인하고 내용을 다시 받지 않아야 한다', async () => {
    const { bucket } = createStorage();
    bucket.list.mockResolvedValue({ data: [{ name: '2.json' }], error: null });
    bucket.download.mockImplementation(async () => ({ data: new Blob([STATE]), error: null }));
    const read = await load();

    await read();
    await read();

    expect(bucket.list).toHaveBeenCalledTimes(2);
    expect(bucket.download).toHaveBeenCalledTimes(1);
  });

  it('새 파일이 생기면, 기억한 내용을 쓰지 않고 새로 받아야 한다', async () => {
    const { bucket } = createStorage();
    bucket.download.mockImplementation(async () => ({ data: new Blob([STATE]), error: null }));
    const read = await load();

    bucket.list.mockResolvedValue({ data: [{ name: '1.json' }], error: null });
    await read();
    bucket.list.mockResolvedValue({ data: [{ name: '2.json' }, { name: '1.json' }], error: null });
    await read();

    expect(bucket.download).toHaveBeenLastCalledWith('state/2.json');
  });

  it('이름을 확인하지 못하면, 기억한 내용이 있어도 닫힘으로 처리해야 한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { bucket } = createStorage();
    bucket.list.mockResolvedValue({ data: [{ name: '1.json' }], error: null });
    bucket.download.mockImplementation(async () => ({ data: new Blob([STATE]), error: null }));
    const read = await load();
    await read();

    bucket.list.mockResolvedValue({ data: null, error: { message: 'boom' } });
    expect(await read()).toBeNull();
  });
});

describe('downloadGalleryThumbnail', () => {
  const ARTWORK = { contentType: 'image/jpeg' as const, id: 'a' };

  beforeEach(() => vi.resetModules());

  /**
   * 저장소에 있는 파일만 돌려주게 하고 작은 이미지를 읽습니다.
   */
  const read = async (files: Record<string, Blob>) => {
    const { bucket } = createStorage();
    bucket.download.mockImplementation(async (path: string) =>
      files[path] ? { data: files[path], error: null } : { data: null, error: { message: '404' } },
    );
    const { downloadGalleryThumbnail } = await import('@/entities/gallery/api/gallery-store');

    return { bucket, result: await downloadGalleryThumbnail(ARTWORK) };
  };

  it('만들어 둔 작은 이미지가 있으면, 큰 이미지를 읽지 않아야 한다', async () => {
    const { bucket, result } = await read({ 'artworks/a/thumb': new Blob(['thumb']) });

    expect(await result?.file.text()).toBe('thumb');
    expect(bucket.download).toHaveBeenCalledTimes(1);
  });

  it('작은 이미지가 없으면, 긴 변 512px의 WebP를 만들어 돌려줘야 한다', async () => {
    const { default: sharp } = await import('sharp');
    const bytes = await sharp({
      create: { background: '#336699', channels: 3, height: 1024, width: 768 },
    })
      .jpeg()
      .toBuffer();
    const { result } = await read({ 'artworks/a/wall': new Blob([new Uint8Array(bytes)]) });
    const metadata = await sharp(await result!.file.arrayBuffer()).metadata();

    expect(metadata).toMatchObject({ format: 'webp', height: 512, width: 384 });
  });

  it('큰 이미지가 깨져 있으면, 실패하지 않고 큰 이미지를 그대로 돌려줘야 한다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { result } = await read({ 'artworks/a/wall': new Blob(['broken']) });

    expect(result).toMatchObject({ contentType: 'image/jpeg' });
    expect(await result?.file.text()).toBe('broken');
  });

  it('작품 파일이 없으면, 이미지를 만들지 않아야 한다', async () => {
    expect((await read({})).result).toBeNull();
  });
});
