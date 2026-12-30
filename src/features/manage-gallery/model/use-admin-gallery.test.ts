import { act, renderHook } from '@testing-library/react';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { GALLERY_STALE_CODE } from '@/entities/gallery/model/stale-error';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { loadGalleryState, loadPhotos } from '@/features/manage-gallery/api/manage-gallery-actions';
import { readAfterGallerySaves } from '@/features/manage-gallery/model/gallery-save-queue';
import { useAdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';

vi.mock('@/features/manage-gallery/api/manage-gallery-actions', () => ({
  loadGalleryState: vi.fn(),
  loadPhotos: vi.fn(),
}));

const initial = { ...createEmptyGalleryState(), revision: 1 };
const saved = {
  ...initial,
  halls: { ...initial.halls, commission: { enabled: false } },
  revision: 2,
};

/** 원할 때 끝낼 수 있는 저장입니다. */
const createPendingSave = () => {
  let finish = () => {};
  const promise = new Promise<{ data: typeof saved; errorMessage: null; ok: true }>(resolve => {
    finish = () => resolve({ data: saved, errorMessage: null, ok: true });
  });

  return { finish, save: vi.fn(() => promise) };
};

const renderGallery = () => renderHook(() => useAdminGallery(initial, []));

describe('useAdminGallery', () => {
  it('다른 화면의 저장이 끝나지 않았으면, 기다렸다가 그 결과에서 이어 저장해야 한다', async () => {
    const gallery = renderGallery();
    const access = renderGallery();
    const first = createPendingSave();
    const second = vi.fn(async () => ({ data: saved, errorMessage: null, ok: true as const }));

    await act(async () => {
      void gallery.result.current.run('first', first.save);
      void access.result.current.run('second', second);
    });
    expect(first.save).toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    await act(async () => first.finish());
    expect(second).toHaveBeenCalledWith(saved);
    expect(access.result.current.state).toBe(saved);
  });

  it('저장 도중 화면을 떠나도, 남은 저장은 앞선 결과에서 이어져야 한다', async () => {
    const { result, unmount } = renderGallery();
    const first = createPendingSave();
    const second = vi.fn(async () => ({ data: saved, errorMessage: null, ok: true as const }));

    await act(async () => {
      void result.current.run('first', first.save);
      void result.current.run('second', second);
    });
    unmount();
    await act(async () => first.finish());

    expect(second).toHaveBeenCalledWith(saved);
  });
});

describe('다른 화면이 먼저 저장했으면', () => {
  const photo = { filePath: 'new.jpg' } as PhotoFileItem;
  const succeed = <T>(data: T) => ({ data, errorMessage: null, ok: true as const });
  const fail = (errorCode?: string) => ({
    data: null,
    errorCode,
    errorMessage: '실패',
    ok: false as const,
  });
  const saveStale = async () => fail(GALLERY_STALE_CODE);
  const latest = { ...saved, revision: 7 };

  beforeEach(() => {
    vi.mocked(loadGalleryState).mockReset().mockResolvedValue(succeed(latest));
    vi.mocked(loadPhotos)
      .mockReset()
      .mockResolvedValue(succeed([photo]));
  });

  it('저장을 막으면, 저절로 바꾸지 않고 최신 내용을 불러올지 물어야 한다', async () => {
    const { result } = renderGallery();
    await act(async () => void (await result.current.run('place', saveStale)));

    expect(result.current.notice).toMatchObject({
      action: { label: '최신 내용 불러오기' },
      tone: 'info',
    });
    expect(result.current.state).toBe(initial);
    expect(loadGalleryState).not.toHaveBeenCalled();
  });

  it('불러오기를 누르면, 최신 설정과 사진으로 바꾸고 그 번호로 저장해야 한다', async () => {
    const { result } = renderGallery();
    const save = vi.fn(async () => succeed(latest));
    await act(async () => void (await result.current.run('place', saveStale)));
    await act(async () => result.current.notice?.action?.onSelect());

    expect(result.current.state).toBe(latest);
    expect(result.current.photoFiles).toEqual([photo]);
    await act(async () => void (await result.current.run('place', save)));
    expect(save).toHaveBeenCalledWith(latest);
  });

  it('불러오지 못하면, 화면을 그대로 두고 다시 불러올 수 있어야 한다', async () => {
    vi.mocked(loadGalleryState).mockRejectedValueOnce(new Error('offline'));
    const { result } = renderGallery();
    await act(async () => void (await result.current.run('place', saveStale)));
    await act(async () => result.current.notice?.action?.onSelect());

    expect(result.current.state).toBe(initial);
    expect(result.current.notice?.tone).toBe('error');
    await act(async () => result.current.notice?.action?.onSelect());
    expect(result.current.state).toBe(latest);
  });

  it('설정만 받고 사진 목록을 못 받으면, 성공으로 알리지 않고 다시 불러올 수 있어야 한다', async () => {
    vi.mocked(loadPhotos).mockRejectedValueOnce(new Error('offline'));
    const { result } = renderGallery();
    await act(async () => void (await result.current.run('place', saveStale)));
    await act(async () => result.current.notice?.action?.onSelect());

    expect(result.current.notice).toMatchObject({
      message: expect.stringContaining('사진 목록'),
      tone: 'error',
    });
    await act(async () => result.current.notice?.action?.onSelect());
    expect(result.current.photoFiles).toEqual([photo]);
    expect(result.current.notice?.tone).toBe('success');
  });

  it('합쳐서 저장됐어도, 불러오기 전에는 옛 번호로 저장을 시도해야 한다', async () => {
    const { result } = renderGallery();
    await act(async () => void (await result.current.run('hall', async () => succeed(latest))));
    expect(result.current.state.halls.commission.enabled).toBe(false);

    const save = vi.fn(saveStale);
    await act(async () => void (await result.current.run('place', save)));
    expect(save).toHaveBeenCalledWith({ ...latest, revision: initial.revision });
  });
});

describe('saveWithPhotos', () => {
  const photo = { filePath: 'new.jpg' } as PhotoFileItem;
  const save = vi.fn(async () => ({ data: saved, errorMessage: null, ok: true as const }));

  beforeEach(() => {
    save.mockClear();
    vi.mocked(loadPhotos).mockReset();
  });

  it('처음에 사진 목록을 못 받았으면, 다시 받은 목록으로 저장해야 한다', async () => {
    vi.mocked(loadPhotos).mockResolvedValue({ data: [photo], errorMessage: null, ok: true });
    const { result } = renderHook(() => useAdminGallery(initial, null));
    await act(async () => void (await result.current.saveWithPhotos(save)));

    expect(save).toHaveBeenCalledWith([photo]);
  });

  it('사진 목록을 끝내 못 받으면, 저장하지 않아야 한다', async () => {
    vi.mocked(loadPhotos).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useAdminGallery(initial, null));
    await act(async () => expect((await result.current.saveWithPhotos(save)).ok).toBe(false));

    expect(save).not.toHaveBeenCalled();
  });

  it('먼저 보낸 사진 요청이 늦게 도착하면, 새 목록을 옛 목록으로 되돌리지 않아야 한다', async () => {
    const answers: ((photos: PhotoFileItem[]) => void)[] = [];
    vi.mocked(loadPhotos).mockImplementation(
      () =>
        new Promise(resolve =>
          answers.push(data => resolve({ data, errorMessage: null, ok: true })),
        ),
    );
    const { result } = renderGallery();

    await act(async () => {
      void result.current.refreshPhotos();
      void result.current.refreshPhotos();
      answers[1]([photo]);
    });
    await act(async () => answers[0]([]));
    expect(result.current.photoFiles).toEqual([photo]);
  });
});

describe('readAfterGallerySaves', () => {
  it('저장 중이면, 끝난 뒤에 읽어야 한다', async () => {
    const { result } = renderGallery();
    const pending = createPendingSave();
    const read = vi.fn(async () => 'latest');

    await act(async () => void result.current.run('save', pending.save));
    const reading = readAfterGallerySaves(read);
    await Promise.resolve();
    expect(read).not.toHaveBeenCalled();

    await act(async () => pending.finish());
    await expect(reading).resolves.toBe('latest');
  });

  it('읽는 동안 새 저장이 시작되면, 다시 읽어야 한다', async () => {
    const { result } = renderGallery();
    const pending = createPendingSave();
    const read = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(async () => {
        void result.current.run('save', pending.save);

        return 'old';
      })
      .mockResolvedValueOnce('latest');

    await act(async () => {
      const reading = readAfterGallerySaves(read);
      pending.finish();
      await expect(reading).resolves.toBe('latest');
    });
    expect(read).toHaveBeenCalledTimes(2);
  });
});
