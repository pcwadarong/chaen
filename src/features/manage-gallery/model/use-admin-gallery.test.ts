import { act, renderHook, waitFor } from '@testing-library/react';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { loadPhotos } from '@/features/manage-gallery/api/manage-gallery-actions';
import { readAfterGallerySaves } from '@/features/manage-gallery/model/gallery-save-queue';
import { useAdminGallery } from '@/features/manage-gallery/model/use-admin-gallery';

vi.mock('@/features/manage-gallery/api/manage-gallery-actions', () => ({ loadPhotos: vi.fn() }));

const initial = createEmptyGalleryState();
const saved = {
  ...initial,
  halls: { ...initial.halls, commission: { enabled: false } },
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

describe('다른 탭이 저장하면', () => {
  const [oldPhoto, newPhoto] = ['old.jpg', 'new.jpg'].map(
    filePath => ({ filePath }) as PhotoFileItem,
  );
  const succeed = <T>(data: T) => ({ data, errorMessage: null, ok: true as const });
  const fail = { data: null, errorMessage: '실패', ok: false as const };
  let otherTab: BroadcastChannel;

  beforeEach(() => {
    vi.mocked(loadPhotos).mockReset();
    otherTab = new BroadcastChannel('gallery-state');
  });

  afterEach(() => otherTab.close());

  /** 요청마다 원하는 때에 답할 수 있게 사진 목록을 읽습니다. */
  const holdLoads = () => {
    const answers: ((photos: PhotoFileItem[]) => void)[] = [];
    vi.mocked(loadPhotos).mockImplementation(
      () => new Promise(resolve => answers.push(photos => resolve(succeed(photos)))),
    );

    return answers;
  };

  it('그 설정과 새 사진 목록을 받은 뒤에 사진 목록을 저장해야 한다', async () => {
    const answers = holdLoads();
    const { result } = renderGallery();
    const save = vi.fn(async () => succeed(saved));
    const action = vi.fn(() => result.current.saveWithPhotos(save));

    otherTab.postMessage(saved);
    await waitFor(() => expect(result.current.state.halls.commission.enabled).toBe(false));
    await act(async () => void result.current.run('place', action));
    expect(action).toHaveBeenCalledWith(saved);
    expect(save).not.toHaveBeenCalled();

    await act(async () => answers[0]([newPhoto]));
    expect(save).toHaveBeenCalledWith([newPhoto]);
  });

  it('먼저 보낸 사진 요청이 늦게 도착하면, 새 목록을 옛 목록으로 되돌리지 않아야 한다', async () => {
    const answers = holdLoads();
    const { result } = renderGallery();

    otherTab.postMessage(saved);
    otherTab.postMessage(saved);
    await waitFor(() => expect(answers).toHaveLength(2));
    await act(async () => answers[1]([oldPhoto, newPhoto]));
    await act(async () => answers[0]([oldPhoto]));

    expect(result.current.photoFiles).toEqual([oldPhoto, newPhoto]);
  });

  it('사진 목록을 끝내 못 받으면, 사진 목록은 저장하지 않고 알리되 다른 설정은 저장해야 한다', async () => {
    vi.mocked(loadPhotos).mockResolvedValue(fail);
    const { result } = renderGallery();
    const savePhotoList = vi.fn(async () => succeed(saved));
    const saveOther = vi.fn(async () => succeed(saved));

    otherTab.postMessage(saved);
    await waitFor(() => expect(loadPhotos).toHaveBeenCalled());
    await act(() =>
      result.current.run('place', () => result.current.saveWithPhotos(savePhotoList)),
    );
    expect(savePhotoList).not.toHaveBeenCalled();
    expect(result.current.notice?.tone).toBe('error');

    await act(() => result.current.run('hall', saveOther));
    expect(saveOther).toHaveBeenCalled();
  });

  it('사진 목록을 못 받았다가 다시 받으면, 새 목록으로 저장해야 한다', async () => {
    vi.mocked(loadPhotos)
      .mockResolvedValueOnce(fail)
      .mockResolvedValue(succeed([newPhoto]));
    const { result } = renderGallery();
    const save = vi.fn(async () => succeed(saved));

    otherTab.postMessage(saved);
    await waitFor(() => expect(loadPhotos).toHaveBeenCalled());
    await act(() => result.current.run('place', () => result.current.saveWithPhotos(save)));

    expect(save).toHaveBeenCalledWith([newPhoto]);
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
