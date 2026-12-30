import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useContext } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';

import type { ReaderTarget } from '@/entities/scene/model/reader-target';
import { createQueryClientWrapper } from '@/shared/lib/test/render-with-query-client';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { BodyHtmlContext } from '@/shared/ui/markdown/body-html';
import { SceneReading } from '@/widgets/detail-page/ui/scene-reading';

vi.mock('use-intl', () => ({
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

  render(<SceneReading reader={reader} resume={<h1>전체 경력</h1>} />, {
    wrapper: createQueryClientWrapper(),
  });
  return reader;
};
const morning = { kind: 'articles', slug: 'morning' } as const;
const document = {
  kind: 'articles',
  item: {
    publish_at: '2026-06-04',
    id: '1',
    slug: 'morning',
    title: '아침의 관측소',
    description: '별을 셉니다.',
    tags: ['star'],
    view_count: 12,
  },
  html: '<p>본문</p>',
  tagLabels: ['별'],
  relatedArticles: [],
};
vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));
vi.mock('@/widgets/article-comments', () => ({
  ArticleCommentsSection: () => <section aria-label="댓글" />,
}));
vi.mock('@/widgets/detail-page/ui/admin-detail-actions-gate', () => ({
  AdminDetailActionsGate: () => null,
}));
vi.mock('@/features/manage-article/api/delete-article', () => ({ deleteArticleAction: vi.fn() }));
vi.mock('@/features/track-article-view/api/increment-article-view-count-action', () => ({
  incrementArticleViewCountAction: vi.fn(async () => ({ ok: true, data: { viewCount: 13 } })),
}));
vi.mock('@/shared/providers', () => ({ useAuth: () => ({ isAdmin: false, isReady: true }) }));

afterEach(() => vi.unstubAllGlobals());

it('읽을 것이 없으면 창을 띄우지 않아야 한다', () => {
  openReader(null);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('글을 열면 그 언어의 상세 정보와 댓글을 표시하고 왼쪽 목록 없이 조회수를 반영해야 한다', async () => {
  const read = vi.fn().mockResolvedValue(Response.json(document));
  vi.stubGlobal('fetch', read);
  openReader(morning);
  expect(screen.getByRole('status').textContent).toBe('readerLoading');
  expect(await screen.findByRole('heading', { name: '아침의 관측소' })).toBeTruthy();
  expect(screen.getByText('2026-06-04')).toBeTruthy();
  expect(screen.getByText('본문')).toBeTruthy();
  expect(read.mock.calls[0][0]).toBe('/api/reader?kind=articles&locale=ko&slug=morning&v=2');
  expect(screen.getByText('별을 셉니다.')).toBeTruthy();
  expect(screen.getByRole('link', { name: '#별' })).toBeTruthy();
  expect(screen.getByRole('region', { name: '댓글' })).toBeTruthy();
  expect(screen.queryByRole('complementary')).toBeNull();
  expect(await screen.findByText('13')).toBeTruthy();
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

it('읽기 창의 수정 링크는 현재 탭을 이동시키지 않고 브라우저가 새 탭에서 열어야 한다', () => {
  const reader = {
    back: vi.fn(),
    close: vi.fn(),
    open: vi.fn(),
    target: { kind: 'resume' } as const,
  };
  render(
    <MemoryRouter>
      <SceneReading
        reader={reader}
        resume={<AppLink href="/admin/articles/1/edit">수정</AppLink>}
      />
    </MemoryRouter>,
  );
  const edit = screen.getByRole('link', { name: '수정' });
  // 라우터가 현재 탭으로 이동하면 브라우저의 기본 링크 동작이 취소됩니다.
  expect(fireEvent.click(edit)).toBe(true);
  expect(edit.getAttribute('target')).toBe('_blank');
  expect(edit.getAttribute('rel')).toContain('noopener');
  expect(reader.open).not.toHaveBeenCalled();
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

it('이력서는 원문 외에 별도 링크나 요청을 추가하지 않아야 한다', () => {
  const read = vi.fn();
  vi.stubGlobal('fetch', read);
  const { close } = openReader({ kind: 'resume' });
  expect(
    screen
      .getByRole('dialog', { name: 'readerNames.resume' })
      .contains(screen.getByText('전체 경력')),
  ).toBe(true);
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByRole('link')).toBeNull();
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
