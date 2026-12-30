/* @vitest-environment node */

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { runAfterResponse } from '@/shared/lib/http/run-after-response';

vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/http/run-after-response', () => ({ runAfterResponse: vi.fn() }));

const STATE_JSON = JSON.stringify(createEmptyGalleryState());

describe('updateGalleryState', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.mocked(runAfterResponse).mockReset();
  });

  /**
   * 비공개 버킷에 상태 파일을 넣고 저장 함수를 같은 모듈 판에서 불러옵니다.
   */
  const load = async (files: Record<string, string>) => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPrivate, filesPublic } = setTestFilesBuckets({ private: files });
    const store = await import('@/entities/gallery/api/gallery-store');

    return { filesPrivate, filesPublic, ...store };
  };

  /** 비공개 버킷의 상태 파일 키를 이름 순으로 돌려줍니다. */
  const listStateKeys = async (bucket: Awaited<ReturnType<typeof load>>['filesPrivate']) =>
    (await bucket.bucket.list({ prefix: 'gallery/state/' })).objects.map(({ key }) => key);

  it('저장된 상태가 있으면, 그 상태를 바꿔 새 파일로 저장해야 한다', async () => {
    const { filesPrivate, filesPublic, updateGalleryState } = await load({
      'gallery/state/000000000000001-a.json': STATE_JSON,
    });

    const nextState = await updateGalleryState(current => ({
      ...current,
      halls: { ...current.halls, portfolio: { enabled: false } },
    }));
    const keys = await listStateKeys(filesPrivate);
    const saved = filesPrivate.read(keys.at(-1)!);

    expect(nextState.halls.portfolio.enabled).toBe(false);
    expect(keys).toHaveLength(2);
    expect(saved?.contentType).toBe('application/json');
    expect(JSON.parse(new TextDecoder().decode(saved?.body)).halls.portfolio.enabled).toBe(false);
    expect((await filesPublic.bucket.list({ prefix: '' })).objects).toEqual([]);
  });

  it('두 저장이 같은 상태를 읽고 동시에 저장하면, 두 변경이 모두 남아야 한다', async () => {
    const { updateGalleryState, readGalleryStateForAdmin } = await load({
      'gallery/state/000001700000000-a.json': STATE_JSON,
    });
    const setHall = (hallId: 'commission' | 'illustration') =>
      updateGalleryState(state => ({
        ...state,
        halls: { ...state.halls, [hallId]: { ...state.halls[hallId], enabled: false } },
      }));

    await Promise.all([setHall('commission'), setHall('illustration')]);

    const { halls } = await readGalleryStateForAdmin();
    expect([halls.commission.enabled, halls.illustration.enabled]).toEqual([false, false]);
  });

  it('저장한 적이 없을 때 동시에 저장해도, 두 변경이 모두 남아야 한다', async () => {
    const { readGalleryStateForAdmin, updateGalleryState } = await load({});

    await Promise.all(
      (['commission', 'illustration'] as const).map(hallId =>
        updateGalleryState(state => ({
          ...state,
          halls: { ...state.halls, [hallId]: { ...state.halls[hallId], enabled: false } },
        })),
      ),
    );

    const { halls } = await readGalleryStateForAdmin();
    expect([halls.commission.enabled, halls.illustration.enabled]).toEqual([false, false]);
  });

  it('화면이 아는 번호가 최신이면 저장하고, 옛 번호면 덮어쓰지 않아야 한다', async () => {
    const { filesPrivate, readGalleryStateForAdmin, updateGalleryState } = await load({
      'gallery/state/000001700000000-a.json': STATE_JSON,
    });
    const { revision } = await readGalleryStateForAdmin();

    const saved = await updateGalleryState(state => state, revision);
    expect(saved.revision).toBe(revision + 1);
    expect((await readGalleryStateForAdmin()).revision).toBe(saved.revision);

    await expect(updateGalleryState(state => state, revision)).rejects.toMatchObject({
      message: expect.stringContaining('다른 화면이 먼저'),
    });
    const keys = await listStateKeys(filesPrivate);
    expect(keys).toHaveLength(2);
    expect(new TextDecoder().decode(filesPrivate.read(keys[1])?.body)).not.toContain('revision');
  });

  it('번호를 확인한 직후 다른 저장이 끼어들면, 그 위에 다시 저장하지 않아야 한다', async () => {
    const { filesPrivate, updateGalleryState } = await load({});

    await expect(
      updateGalleryState(state => {
        filesPrivate.put('gallery/state/000000000000001.json', STATE_JSON);

        return state;
      }, 0),
    ).rejects.toThrow('다른 화면이 먼저');
    expect(await listStateKeys(filesPrivate)).toHaveLength(1);
  });

  it('계속 다른 저장에 밀리면, 덮어쓰지 않고 실패해야 한다', async () => {
    const { filesPrivate, updateGalleryState } = await load({});
    vi.spyOn(filesPrivate.bucket, 'put').mockResolvedValue(null);

    await expect(updateGalleryState(state => state)).rejects.toThrow();
  });

  it('방금 만든 파일은 다섯 개를 넘어도, 느린 저장과 겹치지 않게 남겨야 한다', async () => {
    const { filesPrivate, updateGalleryState } = await load({});

    for (let count = 0; count < 7; count += 1) await updateGalleryState(state => state);

    expect(runAfterResponse).not.toHaveBeenCalled();
    expect(await listStateKeys(filesPrivate)).toHaveLength(7);
  });

  it.each([
    ['내용이 깨져 있으면', '{"version":1}'],
    ['JSON이 아니면', 'not json'],
  ])('%s, 빈 상태로 덮어쓰지 않아야 한다', async (_label, body) => {
    const { filesPrivate, updateGalleryState } = await load({ 'gallery/state/1.json': body });

    await expect(updateGalleryState(state => state)).rejects.toThrow();
    expect(await listStateKeys(filesPrivate)).toEqual(['gallery/state/1.json']);
  });

  it('목록을 읽지 못하면, 저장하지 않아야 한다', async () => {
    const { filesPrivate, updateGalleryState } = await load({});
    vi.spyOn(filesPrivate.bucket, 'list').mockRejectedValue(new Error('timeout'));
    const put = vi.spyOn(filesPrivate.bucket, 'put');

    await expect(updateGalleryState(state => state)).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
  });

  it('상태 파일이 다섯 개를 넘으면, 응답 뒤에 오래된 것부터 지워 다섯 개만 남겨야 한다', async () => {
    const files = Object.fromEntries(
      Array.from({ length: 6 }, (_, index) => [
        `gallery/state/00000000000000${index}-x.json`,
        STATE_JSON,
      ]),
    );
    const { filesPrivate, updateGalleryState } = await load(files);

    await updateGalleryState(state => state);
    expect(await listStateKeys(filesPrivate)).toHaveLength(7);

    await (vi.mocked(runAfterResponse).mock.calls[0][0] as () => Promise<unknown>)();
    const keys = await listStateKeys(filesPrivate);

    expect(keys).toHaveLength(5);
    expect(keys[0]).toBe('gallery/state/000000000000002-x.json');
  });
});

describe('작품 이미지 올리기', () => {
  beforeEach(() => vi.resetModules());

  it('올릴 자리는 작품마다 새 id의 full, wall 경로여야 한다', async () => {
    const { createArtworkUploadTargets, isUploadableArtworkPath } =
      await import('@/entities/gallery/api/gallery-store');
    const [first, second] = createArtworkUploadTargets(2);

    expect(first.full.path).toBe(`artworks/${first.id}/full`);
    expect(first.wall.path).toBe(`artworks/${first.id}/wall`);
    expect(first.id).not.toBe(second.id);
    expect(isUploadableArtworkPath(first.full.path)).toBe(true);
  });

  it.each([
    'artworks/../state/x.json',
    'state/1.json',
    'artworks/not-a-uuid/full',
    'artworks/00000000-0000-0000-0000-000000000000/thumb',
  ])('%s는 브라우저가 올릴 수 없어야 한다', async path => {
    const { isUploadableArtworkPath } = await import('@/entities/gallery/api/gallery-store');

    expect(isUploadableArtworkPath(path)).toBe(false);
  });

  it('올린 이미지는 비공개 버킷에 두고, 두 크기가 모두 있어야 올렸다고 봐야 한다', async () => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPrivate, filesPublic } = setTestFilesBuckets();
    const { hasUploadedArtworkFiles, storeGalleryArtworkFile } =
      await import('@/entities/gallery/api/gallery-store');
    const image = new Blob(['jpg'], { type: 'image/jpeg' });

    await storeGalleryArtworkFile('artworks/a/wall', image);
    expect(await hasUploadedArtworkFiles('a')).toBe(false);

    await storeGalleryArtworkFile('artworks/a/full', image);
    expect(await hasUploadedArtworkFiles('a')).toBe(true);
    expect(filesPrivate.read('gallery/artworks/a/full')?.contentType).toBe('image/jpeg');
    expect(filesPublic.read('gallery/artworks/a/full')).toBeUndefined();
  });

  it('작품 파일을 지우면, 세 크기를 모두 지우고 다른 작품은 남겨야 한다', async () => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { filesPrivate } = setTestFilesBuckets({
      private: {
        'gallery/artworks/a/full': 'f',
        'gallery/artworks/a/thumb': 't',
        'gallery/artworks/a/wall': 'w',
        'gallery/artworks/b/full': 'f',
      },
    });
    const { removeGalleryArtworkFiles } = await import('@/entities/gallery/api/gallery-store');

    await removeGalleryArtworkFiles(['a']);

    expect(
      (await filesPrivate.bucket.list({ prefix: 'gallery/' })).objects.map(({ key }) => key),
    ).toEqual(['gallery/artworks/b/full']);
  });
});

describe('readGalleryStateForAdmin', () => {
  beforeEach(() => vi.resetModules());

  it('저장된 적이 없으면 빈 상태를, 파일이 깨져 있으면 예외를 돌려줘야 한다', async () => {
    const { setTestFilesBuckets } = await import('@/shared/lib/test/test-files-bucket');
    const { readGalleryStateForAdmin } = await import('@/entities/gallery/api/gallery-store');

    setTestFilesBuckets();
    expect(await readGalleryStateForAdmin()).toEqual({ ...createEmptyGalleryState(), revision: 0 });

    setTestFilesBuckets({ private: { 'gallery/state/1.json': '{}' } });
    await expect(readGalleryStateForAdmin()).rejects.toThrow();
  });
});

describe('readGalleryState', () => {
  const STATE = STATE_JSON;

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

  it('지운 파일의 이름을 다시 쓰면, 기억한 내용을 쓰지 않고 새로 받아야 한다', async () => {
    const { filesPrivate, get, read } = await load({ 'gallery/state/1.json': STATE });

    await read();
    filesPrivate.put('gallery/state/1.json', STATE, undefined, new Date(1));
    await read();

    expect(get).toHaveBeenCalledTimes(2);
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
