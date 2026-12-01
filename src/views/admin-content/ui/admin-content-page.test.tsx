/* @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { type AnchorHTMLAttributes, type ReactNode } from 'react';

import { AdminContentPage } from '@/views/admin-content/ui/admin-content-page';

import '@testing-library/jest-dom/vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('AdminContentPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        disconnect() {}

        observe() {}

        unobserve() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const now = Date.parse('2026-04-01T00:00:00.000Z');
  const articles = [
    {
      id: 'article-1',
      title: '글 1',
      slug: 'article-1',
      visibility: 'public' as const,
      publish_at: '2026-03-20T09:00:00.000Z',
      thumbnail_url: null,
      created_at: '2026-03-18T09:00:00.000Z',
      updated_at: '2026-03-21T09:00:00.000Z',
      view_count: 42,
    },
  ];

  const projects = [
    {
      id: 'project-1',
      title: '프로젝트 1',
      slug: 'project-1',
      visibility: 'public' as const,
      publish_at: '2026-03-20T09:00:00.000Z',
      display_order: 1,
      thumbnail_url: null,
      created_at: '2026-03-18T09:00:00.000Z',
      updated_at: '2026-03-21T09:00:00.000Z',
    },
    {
      id: 'project-2',
      title: '프로젝트 2',
      slug: 'project-2',
      visibility: 'public' as const,
      publish_at: '2026-03-19T09:00:00.000Z',
      display_order: 2,
      thumbnail_url: null,
      created_at: '2026-03-17T09:00:00.000Z',
      updated_at: '2026-03-20T09:00:00.000Z',
    },
  ];

  /**
   * 정렬 모드를 켭니다.
   */
  const startOrdering = () => {
    fireEvent.click(screen.getByRole('button', { name: '순서 바꾸기' }));
  };

  it('프로젝트 탭이 기본 활성 상태일 때, 정렬 모드를 시작하면 저장 액션과 이동 컨트롤이 렌더링되어야 한다', () => {
    render(<AdminContentPage now={now} articles={articles} projects={projects} />);

    expect(screen.getByRole('button', { name: 'Projects' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('프로젝트 1')).toBeTruthy();

    startOrdering();

    expect(screen.getByRole('button', { name: '저장' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' })).toBeTruthy();
  });

  it('정렬 모드에서 순서를 바꾼 뒤 저장하면, 서버 액션은 현재 화면 순서의 프로젝트 id 배열을 받아야 한다', async () => {
    const handleSaveProjectOrder = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onSaveProjectOrder={handleSaveProjectOrder}
        projects={projects}
      />,
    );

    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '프로젝트 1 아래로 이동' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => {
      expect(handleSaveProjectOrder).toHaveBeenCalledWith(['project-2', 'project-1']);
    });
  });

  it('순서 저장이 실패하면, 정렬 모드에 남아 실패를 알리고 다시 저장할 수 있어야 한다', async () => {
    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onSaveProjectOrder={vi.fn().mockRejectedValue(new Error('failed'))}
        projects={projects}
      />,
    );

    startOrdering();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('순서를 저장하지 못했어요');
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });

  it('공개 상태 변경이 실패하면, 스위치는 원래 상태로 돌아가고 실패를 알려야 한다', async () => {
    render(
      <AdminContentPage
        now={now}
        articles={articles}
        onToggleProjectVisibility={vi.fn().mockRejectedValue(new Error('failed'))}
        projects={projects}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: '프로젝트 1 공개' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('공개 상태를 바꾸지 못해');
    expect(screen.getByRole('switch', { name: '프로젝트 1 공개' })).toBeChecked();
  });

  it('공개된 글일 때, 제목은 공개된 원본으로 가고 연필은 고치는 화면으로 가야 한다', () => {
    render(<AdminContentPage now={now} articles={articles} projects={[]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

    expect(screen.getByText('조회 42')).toBeTruthy();
    expect(screen.getByRole('link', { name: '글 1' })).toHaveAttribute(
      'href',
      '/ko/articles/article-1',
    );
    expect(screen.getByRole('link', { name: '글 1 수정' })).toHaveAttribute(
      'href',
      '/admin/articles/article-1/edit',
    );
  });

  it('비공개 글일 때, 열 수 없는 원본 대신 글자만 보이고 고치는 화면으로는 갈 수 있어야 한다', () => {
    render(
      <AdminContentPage
        now={now}
        articles={[{ ...articles[0], visibility: 'private' as const }]}
        projects={[]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Articles' }));

    expect(screen.getByText('글 1')).toBeTruthy();
    expect(screen.queryByRole('link', { name: '글 1' })).toBeNull();
    expect(screen.getByRole('link', { name: '글 1 수정' })).toBeTruthy();
  });
});
