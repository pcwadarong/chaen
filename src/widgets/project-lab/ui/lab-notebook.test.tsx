import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { LabNotebook } from '@/widgets/project-lab/ui/lab-notebook';

vi.mock('next-intl', () => ({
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

const first = {
  id: '1',
  title: '첫 글',
  slug: 'first',
  description: '첫 요약',
  thumbnail_url: '/image.jpg',
  publish_at: '2026-12-14',
};
const second = { id: '2', title: '둘째 글', slug: 'second', description: '둘째 요약' };
const third = { id: '3', title: '셋째 글', slug: 'third' };

it('한 펼침면의 두 글은 각각의 썸네일과 상세 링크를 가져야 하고 홀수 마지막 장은 왼쪽만 채워야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [first, second], nextCursor: 'after', totalCount: 3 }),
    )
    .mockResolvedValueOnce(Response.json({ items: [third], nextCursor: null }));
  vi.stubGlobal('fetch', read);
  const onPage = vi.fn();
  const close = openNotes(onPage);
  await screen.findByText('첫 요약');
  expect(screen.getByText('둘째 요약')).toBeTruthy();
  expect(screen.getByRole('link', { name: /첫 글/ }).getAttribute('href')).toBe('/articles/first');
  expect(screen.getByRole('link', { name: /둘째 글/ }).getAttribute('href')).toBe(
    '/articles/second',
  );
  expect(onPage).toHaveBeenLastCalledWith({
    locale: 'ko',
    index: 0,
    left: {
      title: '첫 글',
      summary: '첫 요약',
      date: '2026-12-14',
      thumbnail: '/image.jpg',
      linkLabel: 'notesOpen',
      href: '/articles/first',
    },
    right: {
      title: '둘째 글',
      summary: '둘째 요약',
      date: null,
      thumbnail: null,
      linkLabel: 'notesOpen',
      href: '/articles/second',
    },
  });
  expect(read).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'notesNext' }));
  await screen.findByText('셋째 글');
  expect(read.mock.calls[1][0]).toContain('cursor=after');
  expect(screen.queryByRole('link', { name: /둘째 글/ })).toBeNull();
  expect(screen.getByRole('link', { name: /셋째 글/ }).getAttribute('href')).toBe(
    '/articles/third',
  );
  expect(onPage).toHaveBeenLastCalledWith({
    locale: 'ko',
    index: 1,
    left: expect.objectContaining({ title: '셋째 글' }),
    right: null,
  });
  expect(screen.getByText('2 / 2')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'notesPrev' }));
  await screen.findByText('첫 글');
  expect(read).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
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

it('다음 묶음 조회가 실패하면 양쪽 글을 유지하고 재시도한 뒤에도 키보드로 되돌아올 수 있어야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [first, second], nextCursor: 'again' }))
    .mockResolvedValueOnce(Response.json({}, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ items: [third], nextCursor: null }));
  vi.stubGlobal('fetch', read);
  openNotes();
  const link = await screen.findByRole('link', { name: /첫 글/ });
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'close' })),
  );
  fireEvent.keyDown(link, { key: 'ArrowRight' });
  await screen.findByRole('alert');
  expect(screen.getByText('둘째 글')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'notesRetry' }));
  const next = await screen.findByRole('link', { name: /셋째 글/ });
  next.focus();
  fireEvent.keyDown(next, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(screen.getByRole('link', { name: /첫 글/ }));
  const right = screen.getByRole('link', { name: /둘째 글/ });
  right.focus();
  fireEvent.keyDown(right, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('link', { name: /셋째 글/ }));
});

it('한 펼침면이 커서 경계에 걸리면 오른쪽 글을 자동으로 채우고 응답 간 중복 글을 제외해야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [first], nextCursor: 'after' }))
    .mockResolvedValueOnce(Response.json({ items: [first, second, third], nextCursor: null }));
  vi.stubGlobal('fetch', read);
  openNotes();
  await screen.findByText('둘째 글');
  expect(screen.getByText('첫 글')).toBeTruthy();
  expect(screen.queryByText('셋째 글')).toBeNull();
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

it('오른쪽 글만 불러오지 못한 경우 재시도하면 같은 장을 완성하고 글 목록과 같은 이미지 주소를 전달해야 한다', async () => {
  const onPage = vi.fn();
  const read = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [first], nextCursor: 'incomplete' }))
    .mockResolvedValueOnce(Response.json({}, { status: 500 }))
    .mockResolvedValueOnce(
      Response.json({
        items: [{ ...second, thumbnail_url: 'https://example.com/cover.jpg?download=1' }],
        nextCursor: null,
      }),
    );
  vi.stubGlobal('fetch', read);
  openNotes(onPage);
  await screen.findByRole('alert');
  expect(screen.getByText('첫 글')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'notesRetry' }));
  await screen.findByText('둘째 글');
  expect(onPage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      index: 0,
      right: expect.objectContaining({ thumbnail: 'https://example.com/cover.jpg' }),
    }),
  );
});

it('글을 누르면 페이지를 옮기지 않고 읽을 글을 알려야 하고, 새 탭으로 여는 누름은 막지 않아야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: [first], nextCursor: null })),
  );
  const onRead = vi.fn();
  openNotes(undefined, onRead);
  const link = await screen.findByRole('link', { name: /첫 글/ });
  expect(fireEvent.click(link, { metaKey: true })).toBe(true);
  expect(onRead).not.toHaveBeenCalled();
  expect(fireEvent.click(link)).toBe(false);
  expect(onRead).toHaveBeenCalledExactlyOnceWith('first');
});

it('글 링크에서 스와이프해도 링크를 열지 않고 다음 장을 보여 주어야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: [first, second, third], nextCursor: null })),
  );
  openNotes();
  const firstLink = await screen.findByRole('link', { name: /첫 글/ });
  Object.defineProperty(firstLink, 'setPointerCapture', { value: vi.fn() });
  const pointer = (type: string, x: number) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 200 }), {
      pointerId: 12,
      isPrimary: true,
    });
  fireEvent(firstLink, pointer('pointerdown', 260));
  fireEvent(firstLink, pointer('pointerup', 70));
  expect(fireEvent.click(firstLink, { detail: 1 })).toBe(false);
  expect(screen.getByText('셋째 글')).toBeTruthy();
});

it('공개 저장소와 이전 블로그의 표지는 원본 URL 대신 글 ID로 같은 출처에서 읽어야 한다', async () => {
  const onPage = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        items: [
          { ...first, thumbnail_url: 'https://files.chaen.work/article/thumbnails/cover.webp' },
          { ...second, thumbnail_url: 'https://velog.velcdn.com/images/user/post/thumbnail.png' },
        ],
        nextCursor: null,
      }),
    ),
  );
  openNotes(onPage);
  await screen.findByText('둘째 글');
  expect(onPage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      left: expect.objectContaining({ thumbnail: '/api/articles/1/thumbnail' }),
      right: expect.objectContaining({ thumbnail: '/api/articles/2/thumbnail' }),
    }),
  );
});
