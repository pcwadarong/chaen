import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useContext } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import type { ReaderTarget } from '@/entities/scene/model/reader-target';
import { SceneReading } from '@/features/read-in-scene/ui/scene-reading';
import { createQueryClientWrapper } from '@/shared/lib/test/render-with-query-client';
import { BodyHtmlContext } from '@/shared/ui/markdown/body-html';

vi.mock('next-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));
// 배포 빌드처럼 서버가 만든 HTML을 그대로 붙입니다.
vi.mock('@/shared/ui/markdown/markdown-renderer', () => ({
  MarkdownRenderer: () => (
    <div dangerouslySetInnerHTML={{ __html: useContext(BodyHtmlContext)?.html ?? '' }} />
  ),
}));

/** 지정한 글을 읽는 창을 엽니다. */
const openReader = (target: ReaderTarget | null) => {
  const reader = { back: vi.fn(), close: vi.fn(), open: vi.fn(), target };
  const onArticleShown = vi.fn();
  render(
    <SceneReading
      onArticleShown={onArticleShown}
      reader={reader}
      resume={<h1>전체 경력</h1>}
      resumeEnd={<a href="https://chaen.work/ko?at=lab">연구실</a>}
    />,
    { wrapper: createQueryClientWrapper() },
  );
  return { ...reader, onArticleShown };
};
const morning = { kind: 'articles', slug: 'morning' } as const;
const document = { date: '2026-06-04', html: '<p>본문</p>', id: '1', title: '아침의 관측소' };

afterEach(() => vi.unstubAllGlobals());

it('읽을 것이 없으면 창을 띄우지 않아야 한다', () => {
  openReader(null);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('글을 열면 그 언어의 제목, 날짜, 본문을 보여 주고 읽은 글로 한 번 알려야 한다', async () => {
  const read = vi.fn().mockResolvedValue(Response.json(document));
  vi.stubGlobal('fetch', read);
  const { onArticleShown } = openReader(morning);
  expect(screen.getByRole('status').textContent).toBe('readerLoading');
  expect(await screen.findByRole('heading', { name: '아침의 관측소' })).toBeTruthy();
  expect(screen.getByText('2026-06-04')).toBeTruthy();
  expect(screen.getByText('본문')).toBeTruthy();
  expect(read.mock.calls[0][0]).toBe('/api/reader?kind=articles&locale=ko&slug=morning');
  expect(onArticleShown).toHaveBeenCalledExactlyOnceWith('1');
});

it('본문의 사이트 안 글은 같은 창에서, 바깥 링크는 새 탭에서 열려야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        ...document,
        html: '<a href="/ko/project/snowfight">프로젝트</a><a href="https://example.com/">바깥</a>',
      }),
    ),
  );
  const { open } = openReader(morning);
  const inside = await screen.findByRole('link', { name: '프로젝트' });
  // 새 탭으로 열려는 누름은 브라우저에 맡깁니다.
  fireEvent.click(inside, { metaKey: true });
  expect(open).not.toHaveBeenCalled();
  expect(fireEvent.click(inside)).toBe(false);
  expect(open).toHaveBeenCalledExactlyOnceWith({ kind: 'project', slug: 'snowfight' });
  const outside = screen.getByRole('link', { name: '바깥' });
  fireEvent.click(outside);
  expect(outside.getAttribute('target')).toBe('_blank');
  expect(outside.getAttribute('rel')).toContain('noopener');
});

it('링크를 건 사진을 누르면 다른 글로 옮기지 않고 사진이 처리하게 두어야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        ...document,
        html: '<a href="/ko/articles/other"><img alt="사진" data-markdown-viewer-id="1"></a>',
      }),
    ),
  );
  const { open } = openReader(morning);
  const photo = await screen.findByRole('img', { name: '사진' });
  const zoom = vi.fn((event: Event) => event.preventDefault());
  photo.addEventListener('click', zoom);
  fireEvent.click(photo);
  expect(zoom).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
});

it('잠깐 실패하면 다시 시도할 수 있고, 없는 글이면 다시 시도를 권하지 않아야 한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', read);
  openReader(morning);
  expect((await screen.findByRole('alert')).textContent).toContain('readerError');
  fireEvent.click(screen.getByRole('button', { name: 'readerRetry' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('readerMissing'));
  expect(screen.queryByRole('button', { name: 'readerRetry' })).toBeNull();
});

it('이력서는 따로 요청하지 않고 보여 주고, 끝의 링크는 새 탭이 아니라 그대로 이동해야 한다', () => {
  const read = vi.fn();
  vi.stubGlobal('fetch', read);
  const { close } = openReader({ kind: 'resume' });
  expect(
    screen
      .getByRole('dialog', { name: 'readerNames.resume' })
      .contains(screen.getByText('전체 경력')),
  ).toBe(true);
  expect(read).not.toHaveBeenCalled();
  const lab = screen.getByRole('link', { name: '연구실' });
  fireEvent.click(lab);
  expect(lab.getAttribute('target')).toBeNull();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(close).toHaveBeenCalledOnce();
});

it('돌아가기는 한 단계만, 닫기는 창 전체를 닫아야 한다', () => {
  const { back, close } = openReader({ kind: 'resume' });
  fireEvent.click(screen.getByRole('button', { name: 'readerBack' }));
  expect(back).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'readerClose' }));
  expect(close).toHaveBeenCalledOnce();
});
