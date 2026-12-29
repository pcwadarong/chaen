import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { LabNotebook } from '@/widgets/project-lab/ui/lab-notebook';

vi.mock('use-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ prefetch: _prefetch, ...props }: React.ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} />
  ),
}));

/** 응답마다 독립된 캐시를 사용하는 연구 노트를 엽니다. */
const openNotes = (onPage = vi.fn(), onRead = vi.fn()) => {
  const onClose = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <LabNotebook onClose={onClose} onPage={onPage} onRead={onRead} />
    </QueryClientProvider>,
  );
  return onClose;
};

afterEach(() => vi.unstubAllGlobals());

/** 번호만 다른 공개 글입니다. */
const note = (id: number) => ({ id: String(id), title: `글 ${id}`, slug: `note-${id}` });
const notes = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => note(from + i));
const link = (id: number) => screen.queryByRole('link', { name: new RegExp(`^글 ${id}( |$)`) });
const titles = (entries: { title: string }[]) => entries.map(entry => entry.title);

it('한 펼침면은 글 여덟 개를 네 개씩 나눠 적고, 모자란 마지막 장은 남은 글만 보여 주어야 한다', async () => {
  const read = vi.fn().mockResolvedValue(
    Response.json({
      items: [
        { ...note(1), thumbnail_url: '/image.jpg', publish_at: '2026-12-14' },
        ...notes(2, 11),
      ],
      nextCursor: null,
      totalCount: 11,
    }),
  );
  vi.stubGlobal('fetch', read);
  const onPage = vi.fn();
  const close = openNotes(onPage);
  await screen.findByText('글 1');
  expect(screen.getAllByRole('link')).toHaveLength(8);
  expect(link(8)?.getAttribute('href')).toBe('/articles/note-8');
  const [page] = onPage.mock.lastCall!;
  expect(page).toMatchObject({ locale: 'ko', index: 0, heading: 'notesHeading', marked: null });
  expect(page.left[0]).toEqual({
    title: '글 1',
    date: '2026-12-14',
    thumbnail: '/image.jpg',
    href: '/articles/note-1',
  });
  expect(titles(page.left)).toEqual(titles(notes(1, 4)));
  expect(titles(page.right)).toEqual(titles(notes(5, 8)));
  fireEvent.click(screen.getByRole('button', { name: 'notesNext' }));
  expect(screen.getAllByRole('link')).toHaveLength(3);
  const [last] = onPage.mock.lastCall!;
  expect(last).toMatchObject({ index: 1, heading: null, right: [] });
  expect(titles(last.left)).toEqual(titles(notes(9, 11)));
  expect(screen.getByText('2 / 2')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'notesNext' }).getAttribute('aria-disabled')).toBe(
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: 'notesPrev' }));
  expect(link(1)).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
});

it('마우스를 올리거나 초점이 간 줄에만 형광펜을 칠하고, 벗어나면 지워야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: notes(1, 8), nextCursor: null })),
  );
  const onPage = vi.fn();
  openNotes(onPage);
  await screen.findByText('글 1');
  const marked = () => onPage.mock.lastCall![0].marked;
  act(() => link(6)!.focus());
  expect(marked()).toBe(5);
  act(() => link(6)!.blur());
  expect(marked()).toBeNull();
  const pointer = (type: string, pointerType: string) =>
    fireEvent(
      link(2)!,
      Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType, pointerId: 1 }),
    );
  pointer('pointerover', 'touch');
  expect(marked()).toBeNull();
  pointer('pointerout', 'touch');
  pointer('pointerover', 'mouse');
  expect(marked()).toBe(1);
  pointer('pointerout', 'mouse');
  expect(marked()).toBeNull();
});

it.each([true, false])(
  '글 목록을 표시할 수 없을 때 요청 성공 여부(%s)에 맞게 안내하고 글 화면으로 가는 링크는 없어야 한다',
  async ok => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ items: [], nextCursor: null }, { status: ok ? 200 : 500 }),
        ),
    );
    openNotes();
    expect(await screen.findByText(ok ? 'notesEmpty' : 'notesError')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  },
);

it('다음 묶음 조회가 실패하면 보던 글을 유지하고, 재시도한 뒤에도 키보드로 같은 줄을 오갈 수 있어야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: notes(1, 8), nextCursor: 'again' }))
    .mockResolvedValueOnce(Response.json({}, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ items: notes(9, 10), nextCursor: null }));
  vi.stubGlobal('fetch', read);
  openNotes();
  await screen.findByText('글 1');
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'close' })),
  );
  fireEvent.keyDown(link(1)!, { key: 'ArrowRight' });
  await screen.findByRole('alert');
  expect(link(8)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'notesRetry' }));
  await screen.findByText('글 10');
  expect(read.mock.calls[2][0]).toContain('cursor=again');
  act(() => link(10)!.focus());
  fireEvent.keyDown(link(10)!, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(link(2));
  // 다음 장에 같은 줄이 없으면 초점을 잃지 않고 첫 줄로 갑니다.
  act(() => link(7)!.focus());
  fireEvent.keyDown(link(7)!, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(link(9));
});

it('한 펼침면이 커서 경계에 걸리면 남은 줄을 자동으로 채우고 응답 간 중복 글을 제외해야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: notes(1, 5), nextCursor: 'after' }))
    .mockResolvedValueOnce(Response.json({ items: notes(5, 9), nextCursor: null }));
  vi.stubGlobal('fetch', read);
  openNotes();
  await screen.findByText('글 8');
  expect(screen.getAllByRole('link')).toHaveLength(8);
  expect(link(9)).toBeNull();
  expect(read).toHaveBeenCalledTimes(2);
});
it('테스트용 노트를 닫고 실제 노트를 열면 예시 데이터가 공개 목록에 섞이지 않아야 한다', async () => {
  const read = vi.fn().mockResolvedValue(Response.json({ items: [], nextCursor: null }));
  vi.stubGlobal('fetch', read);
  const client = new QueryClient();
  const props = { onClose: vi.fn(), onRead: vi.fn() };
  const view = render(
    <QueryClientProvider client={client}>
      <LabNotebook
        {...props}
        sample={{
          items: [{ id: '1', title: '예시 글', description: null, thumbnail_url: null }],
          nextCursor: null,
          totalCount: 1,
        }}
      />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('예시 글')).toBeTruthy();
  expect(read).not.toHaveBeenCalled();
  view.rerender(
    <QueryClientProvider client={client}>
      <LabNotebook {...props} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('notesEmpty')).toBeTruthy();
  expect(screen.queryByText('예시 글')).toBeNull();
});

it('남은 줄을 불러오지 못한 경우 재시도하면 같은 장을 완성하고 글 목록과 같은 이미지 주소를 전달해야 한다', async () => {
  const onPage = vi.fn();
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: notes(1, 4), nextCursor: 'incomplete' }))
    .mockResolvedValueOnce(Response.json({}, { status: 500 }))
    .mockResolvedValueOnce(
      Response.json({
        items: [{ ...note(5), thumbnail_url: 'https://example.com/cover.jpg?download=1' }],
        nextCursor: null,
      }),
    );
  vi.stubGlobal('fetch', read);
  openNotes(onPage);
  await screen.findByRole('alert');
  expect(link(1)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'notesRetry' }));
  await screen.findByText('글 5');
  expect(onPage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      index: 0,
      right: [expect.objectContaining({ thumbnail: 'https://example.com/cover.jpg' })],
    }),
  );
});

it('글을 누르면 페이지를 옮기지 않고 읽을 글을 알려야 하고, 새 탭으로 여는 누름은 막지 않아야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: [note(1)], nextCursor: null })),
  );
  const onRead = vi.fn();
  openNotes(undefined, onRead);
  await screen.findByText('글 1');
  expect(fireEvent.click(link(1)!, { metaKey: true })).toBe(true);
  expect(onRead).not.toHaveBeenCalled();
  expect(fireEvent.click(link(1)!)).toBe(false);
  expect(onRead).toHaveBeenCalledExactlyOnceWith('note-1');
});

it('글 링크에서 스와이프해도 링크를 열지 않고 다음 장을 보여 주어야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: notes(1, 9), nextCursor: null })),
  );
  openNotes();
  await screen.findByText('글 1');
  const firstLink = link(1)!;
  Object.defineProperty(firstLink, 'setPointerCapture', { value: vi.fn() });
  const pointer = (type: string, x: number) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 200 }), {
      pointerId: 12,
      isPrimary: true,
    });
  fireEvent(firstLink, pointer('pointerdown', 260));
  fireEvent(firstLink, pointer('pointerup', 70));
  expect(fireEvent.click(firstLink, { detail: 1 })).toBe(false);
  expect(link(9)).toBeTruthy();
});

it('공개 저장소와 이전 블로그의 표지는 원본 URL 대신 글 ID로 같은 출처에서 읽어야 한다', async () => {
  const onPage = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        items: [
          { ...note(1), thumbnail_url: 'https://files.chaen.work/article/thumbnails/cover.webp' },
          { ...note(2), thumbnail_url: 'https://velog.velcdn.com/images/user/post/thumbnail.png' },
        ],
        nextCursor: null,
      }),
    ),
  );
  openNotes(onPage);
  await screen.findByText('글 2');
  expect(onPage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      left: [
        expect.objectContaining({ thumbnail: '/api/articles/1/thumbnail' }),
        expect.objectContaining({ thumbnail: '/api/articles/2/thumbnail' }),
      ],
    }),
  );
});
