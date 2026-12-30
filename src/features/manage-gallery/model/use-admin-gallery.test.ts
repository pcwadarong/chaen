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
  halls: { ...initial.halls, commission: { ...initial.halls.commission, enabled: true } },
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
  it('그 결과와 새 사진 목록을 받은 뒤에 이어 저장해야 한다', async () => {
    const photo = { filePath: 'new.jpg' } as PhotoFileItem;
    let finishLoad = () => {};
    vi.mocked(loadPhotos).mockReturnValue(
      new Promise(resolve => {
        finishLoad = () => resolve({ data: [photo], errorMessage: null, ok: true });
      }),
    );
    const { result } = renderGallery();
    const otherTab = new BroadcastChannel('gallery-state');
    const save = vi.fn(async () => ({ data: saved, errorMessage: null, ok: true as const }));

    otherTab.postMessage(saved);
    await waitFor(() => expect(result.current.state).toEqual(saved));
    await act(async () => void result.current.run('place', save));
    expect(save).not.toHaveBeenCalled();

    await act(async () => finishLoad());
    expect(save).toHaveBeenCalledWith(saved);
    expect(result.current.getPhotoFiles()).toEqual([photo]);
    otherTab.close();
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
