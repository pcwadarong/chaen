import { act, renderHook } from '@testing-library/react';
import { vi } from 'vitest';

import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import { updateArtworks } from '@/features/manage-gallery/api/manage-gallery-actions';
import type {
  AdminGallery,
  RunGalleryAction,
} from '@/features/manage-gallery/model/use-admin-gallery';
import { useWorkDrafts } from '@/features/manage-gallery/model/use-work-drafts';
import type { GalleryWork } from '@/features/manage-gallery/model/works';

vi.mock('@/features/manage-gallery/api/manage-gallery-actions', () => ({
  savePhotos: vi.fn(),
  updateArtworks: vi.fn(),
}));

const createText = (title: string) => ({ description: '', period: '', title, translations: {} });
const work: GalleryWork = {
  ...createText(''),
  fullSrc: '',
  hallId: 'illustration',
  id: 'a',
  isPublicFile: false,
  onHome: false,
  slotId: null,
  thumbSrc: '',
};

const saveWithPhotos: AdminGallery['saveWithPhotos'] = save => save([]);

/** 저장 결과를 테스트가 정하는 저장 함수로 훅을 띄웁니다. */
const setup = (save: () => Promise<boolean>) => {
  const run = vi.fn<RunGalleryAction>(async (_key, action) => {
    await action(createEmptyGalleryState());

    return save();
  });

  return renderHook(() => useWorkDrafts([work], { run, saveWithPhotos }));
};

describe('useWorkDrafts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(updateArtworks).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('연달아 고치면, 멈춘 뒤 마지막 내용만 한 번 저장해야 한다', async () => {
    const { result } = setup(async () => true);
    act(() => result.current.edit('a', createText('가')));
    act(() => result.current.edit('a', createText('가나')));
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(updateArtworks).toHaveBeenCalledTimes(1);
    expect(updateArtworks).toHaveBeenCalledWith([{ id: 'a', text: createText('가나') }]);
    expect(result.current.status).toBe('saved');
  });

  it('저장하는 동안 더 고치면, 끝난 뒤 그 내용을 다시 저장해야 한다', async () => {
    let finish: (isSaved: boolean) => void = () => undefined;
    const { result } = setup(() => new Promise(resolve => (finish = resolve)));
    act(() => result.current.edit('a', createText('처음')));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    act(() => result.current.edit('a', createText('나중')));
    await act(async () => finish(true));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(updateArtworks).toHaveBeenCalledTimes(2);
    expect(updateArtworks).toHaveBeenLastCalledWith([{ id: 'a', text: createText('나중') }]);
  });

  it('저장에 실패하면, 고친 내용을 남겨두고 다시 저장할 수 있어야 한다', async () => {
    const save = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const { result } = setup(save);
    act(() => result.current.edit('a', createText('가')));
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('failed');
    expect(result.current.drafts.a.title).toBe('가');

    await act(() => result.current.flush());
    expect(result.current.status).toBe('saved');
    expect(result.current.drafts).toEqual({});
  });

  it('작품을 지워 고친 내용을 버리면, 저장하지 않아야 한다', async () => {
    const { result } = setup(async () => true);
    act(() => result.current.edit('a', createText('가')));
    act(() => result.current.discard(['a']));
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(updateArtworks).not.toHaveBeenCalled();
  });

  it('저장하는 동안 더 고치고 나가려 하면, 나중 내용까지 저장한 뒤 나가도 된다고 알려야 한다', async () => {
    const finishes: ((isSaved: boolean) => void)[] = [];
    const { result } = setup(() => new Promise(resolve => finishes.push(resolve)));
    act(() => result.current.edit('a', createText('처음')));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    act(() => result.current.edit('a', createText('나중')));
    const settled = vi.fn();
    void result.current.settle().then(settled);

    await act(async () => finishes[0](true));
    expect(settled).not.toHaveBeenCalled();
    expect(updateArtworks).toHaveBeenLastCalledWith([{ id: 'a', text: createText('나중') }]);

    await act(async () => finishes[1](true));
    expect(settled).toHaveBeenCalledWith(true);
  });

  it('저장하지 못한 채 나가려 하면, 나가면 안 된다고 알리고 글을 남겨야 한다', async () => {
    const { result } = setup(async () => false);
    act(() => result.current.edit('a', createText('가')));
    let isSettled = true;
    await act(async () => {
      isSettled = await result.current.settle();
    });

    expect(isSettled).toBe(false);
    expect(result.current.drafts.a.title).toBe('가');
  });

  it('저장하기 전에 화면이 사라지면, 남은 글을 바로 저장해야 한다', async () => {
    const { result, unmount } = setup(async () => true);
    act(() => result.current.edit('a', createText('가')));
    unmount();
    await vi.advanceTimersByTimeAsync(0);

    expect(updateArtworks).toHaveBeenCalledWith([{ id: 'a', text: createText('가') }]);
  });
});
